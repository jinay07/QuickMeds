import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator, TouchableOpacity, Platform, Dimensions, Modal, TextInput } from 'react-native';
import React, { useEffect, useState } from 'react';
import MapView, { Marker } from 'react-native-maps';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { Colors } from '@/constants/Colors';
import BackButton from '@/components/BackButton';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useAuth } from '@/contexts/AuthContext';

const STATUSES = [
    'Order Placed',
    'Confirmed by Store',
    'Packed',
    'Dispatched',
    'Out for Delivery',
    'Delivered'
];

export default function OrderDetails() {
    const { orderId, orderData } = useLocalSearchParams();
    const navigation = useNavigation();
    const { currentUser } = useAuth();

    // Initial state from params if available, else null
    const [order, setOrder] = useState<any>(
        orderData && typeof orderData === 'string' ? JSON.parse(orderData) : null
    );
    const [showTaxBreakdown, setShowTaxBreakdown] = useState(false);
    const [partnerInfo, setPartnerInfo] = useState<any>(null);
    const [rating, setRating] = useState(0);
    const [isSubmittingRating, setIsSubmittingRating] = useState(false);
    const [reviewMessage, setReviewMessage] = useState('');
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [tempRating, setTempRating] = useState(0);

    useEffect(() => {
        navigation.setOptions({
            headerTitle: 'Order Details',
            headerTitleAlign: 'center',
            headerStyle: { backgroundColor: '#fff' },
            headerTitleStyle: { color: Colors.light.primary, fontWeight: '600', fontSize: 18 },
            headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
        });
    }, []);

    // Effect 1: Listen for DB updates
    useEffect(() => {
        if (!currentUser || !orderId) return;

        const orderDocId = Array.isArray(orderId) ? orderId[0] : orderId;
        if (!orderDocId) return;

        const unsub = onSnapshot(doc(db, 'orders', orderDocId), (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().getTime() :
                    (data.createdAt instanceof Date ? data.createdAt.getTime() : new Date(data.createdAt).getTime());

                const estimatedDelivery = data.estimatedDelivery?.toDate ? data.estimatedDelivery.toDate().getTime() :
                    (data.estimatedDelivery ? new Date(data.estimatedDelivery).getTime() : createdAt + 900000);
                
                let earlyOffset = 0;
                if (docSnap.id) {
                    const magicNumber = docSnap.id.charCodeAt(0) % 3;
                    if (magicNumber === 1) earlyOffset = 2 * 60 * 1000;
                    if (magicNumber === 2) earlyOffset = 5 * 60 * 1000;
                }

                const now = Date.now();
                const totalDuration = Math.max(60000, estimatedDelivery - createdAt - earlyOffset);
                const elapsed = now - createdAt;

                let displayStatus = data.status || 'Order Placed';
                // Map delivery app statuses to customer app statuses
                if (data.status === 'Assigned') displayStatus = 'Dispatched';
                if (data.status === 'Picked Up') displayStatus = 'Out for Delivery';

                // If any items are missing an imageUrl (older orders), fetch them dynamically
                if (data.items) {
                    const categoriesList = [
                        'Ayurvedic Products', 'Diabetic Care', 'Fitness Supplements', 
                        'Health Foods', 'Homeopathy Care', 'Medicines', 
                        'Skin Care', 'Sports Nutrition'
                    ];
                    import('firebase/firestore').then(({ getDoc, doc }) => {
                        data.items.forEach((item: any, index: number) => {
                            if (!item.imageUrl) {
                                const medId = item.medicineId || item.id;
                                if (!medId) return;
                                
                                // Search root medicines collection for the image
                                const searchCategories = async () => {
                                    const snap = await getDoc(doc(db, 'medicines', medId));
                                    if (snap.exists() && snap.data().imageUrl) {
                                        setOrder((prev: any) => {
                                            if (!prev || !prev.items) return prev;
                                            const newItems = [...prev.items];
                                            newItems[index] = { ...newItems[index], imageUrl: snap.data().imageUrl };
                                            return { ...prev, items: newItems };
                                        });
                                    }
                                };
                                searchCategories();
                            }
                        });
                    });
                }

                setOrder({
                    id: docSnap.id,
                    ...data,
                    createdAt,
                    status: displayStatus
                });

                // Dynamically fetch actual pharmacy name if we have the ID
                if (data.pharmacyId) {
                    import('firebase/firestore').then(({ getDoc, doc }) => {
                        getDoc(doc(db, 'pharmacies', data.pharmacyId)).then(sellerDoc => {
                            if (sellerDoc.exists()) {
                                const realName = sellerDoc.data().name;
                                if (realName) {
                                    setOrder((prev: any) => ({ ...prev, pharmacyName: realName }));
                                }
                            }
                        });
                    });
                }

                // Dynamically fetch Delivery Partner info if assigned
                if (data.deliveryPartnerId) {
                    import('firebase/firestore').then(({ getDoc, doc }) => {
                        getDoc(doc(db, 'deliveryPartners', data.deliveryPartnerId)).then(partnerDoc => {
                            if (partnerDoc.exists()) {
                                setPartnerInfo(partnerDoc.data());
                            }
                        });
                    });
                }
                
                if (data.deliveryRating && !rating) {
                    setRating(data.deliveryRating);
                }

            } else {
                // Handle case where doc doesn't exist (deleted?)
                console.log("Order document does not exist");
            }
        }, (err) => {
            console.error("Order listener error:", err);
        });

        return () => unsub();
    }, [currentUser, orderId]);

    // Remove Time-based simulation - trust the database status
    // The delivery partner app will update the status to 'Assigned', 'Picked Up', and 'Delivered'
    // in real-time which is captured by the onSnapshot listener above.

    if (!order) return <View style={styles.center}><ActivityIndicator size="large" color={Colors.light.primary} /></View>;

    const currentStatusIndex = STATUSES.indexOf(order.status);
    const activeIndex = currentStatusIndex !== -1 ? currentStatusIndex : 0;

    const openReviewModal = (star: number) => {
        if (order.deliveryRating || isSubmittingRating) return;
        setTempRating(star);
        setShowReviewModal(true);
    };

    const handleRatePartner = async () => {
        if (!order.deliveryPartnerId || !currentUser || isSubmittingRating || tempRating === 0) return;
        setRating(tempRating);
        setIsSubmittingRating(true);
        setShowReviewModal(false);
        const selectedRating = tempRating;

        try {
            const { doc, getDoc, updateDoc, collection, addDoc } = await import('firebase/firestore');
            const partnerRef = doc(db, 'deliveryPartners', order.deliveryPartnerId);
            const partnerSnap = await getDoc(partnerRef);
            
            if (partnerSnap.exists()) {
                const pData = partnerSnap.data();
                const currentAvg = pData.averageRating || 5;
                const currentCount = pData.ratingCount || 0;
                
                const newCount = currentCount + 1;
                const newAvg = ((currentAvg * currentCount) + selectedRating) / newCount;
                
                await updateDoc(partnerRef, {
                    averageRating: newAvg,
                    ratingCount: newCount
                });

                // Save review to subcollection
                const reviewsRef = collection(db, 'deliveryPartners', order.deliveryPartnerId, 'reviews');
                await addDoc(reviewsRef, {
                    rating: selectedRating,
                    message: reviewMessage,
                    customerName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Customer',
                    createdAt: Date.now(),
                    orderId: order.id
                });
            }
            
            await updateDoc(doc(db, 'orders', order.id), {
                deliveryRating: selectedRating,
                deliveryReview: reviewMessage
            });
            
            setOrder({...order, deliveryRating: selectedRating, deliveryReview: reviewMessage});
        } catch (e) {
            console.error('Error submitting rating:', e);
        } finally {
            setIsSubmittingRating(false);
            setReviewMessage('');
            setTempRating(0);
        }
    };

    return (
        <ScrollView style={styles.container}>
            {/* Header Info */}
            <View style={styles.section}>
                <View style={styles.rowWrap}>
                    <Text style={styles.orderId}>Order #{order.orderId || (order.id ? order.id.slice(0, 6) : 'Wait...')}</Text>
                    <Text style={styles.date}>
                        {`${new Date(order.createdAt).getDate().toString().padStart(2, '0')}/${(new Date(order.createdAt).getMonth() + 1).toString().padStart(2, '0')}/${new Date(order.createdAt).getFullYear()}`}
                    </Text>
                </View>
                <Text style={styles.seller}>Sold by: {order.pharmacyName || order.sellerId || 'QuickMeds'}</Text>
                <Text style={[styles.status, { color: order.status === 'Delivered' ? 'green' : order.status === 'Cancelled' ? 'red' : Colors.light.primary }]}>
                    {order.status}
                </Text>
                {order.status === 'Cancelled' && order.cancelReason && (
                    <View style={{ backgroundColor: '#fef2f2', padding: 12, borderRadius: 8, marginTop: 10, borderWidth: 1, borderColor: '#fecaca' }}>
                        <Text style={{ color: '#ef4444', fontWeight: 'bold', marginBottom: 4 }}>Order Cancelled</Text>
                        <Text style={{ color: '#ef4444', fontSize: 13 }}>{order.cancelReason}</Text>
                    </View>
                )}
                {order.deliveryWindow && order.status !== 'Delivered' && order.status !== 'Cancelled' && (
                    <View>
                        <Text style={styles.etaText || { marginTop: 5, fontSize: 14, fontWeight: '500', color: '#444' }}>
                            Estimated Delivery: {order.deliveryWindow.formatted}
                        </Text>
                        {order.etaAdjustedDueToTraffic && (
                            <Text style={{ fontSize: 12, color: '#f57c00', marginTop: 2 }}>
                                ETA adjusted due to traffic conditions
                            </Text>
                        )}
                    </View>
                )}
            </View>

            {/* Status Stepper */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Track Order</Text>
                <View style={styles.stepperContainer}>
                    {STATUSES.map((status, index) => {
                        const isCompleted = index <= activeIndex;
                        const isCurrent = index === activeIndex;

                        return (
                            <View key={index} style={styles.stepRow}>
                                {/* Line */}
                                <View style={styles.stepIndicator}>
                                    <View style={[styles.circle, isCompleted && styles.circleActive]}>
                                        {isCompleted && <Ionicons name="checkmark" size={12} color="#fff" />}
                                    </View>
                                    {index < STATUSES.length - 1 && (
                                        <View style={[styles.line, index < activeIndex && styles.lineActive]} />
                                    )}
                                </View>
                                {/* Text */}
                                <View style={styles.stepContent}>
                                    <Text style={[styles.stepText, isCompleted && styles.stepTextActive]}>
                                        {status}
                                    </Text>
                                    {isCurrent && status !== 'Delivered' && <Text style={styles.currentLabel}>In Progress</Text>}
                                </View>
                            </View>
                        );
                    })}
                </View>
            </View>

            {/* Delivery Partner & PIN Section */}
            {order.deliveryPin && order.status !== 'Delivered' && order.status !== 'Cancelled' && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Delivery Security</Text>
                    <View style={styles.pinContainer}>
                        <Text style={styles.pinLabel}>Delivery PIN</Text>
                        <Text style={styles.pinValue}>{order.deliveryPin}</Text>
                        <Text style={styles.pinHelpText}>Share this PIN with the delivery partner upon arrival</Text>
                    </View>
                </View>
            )}

            {order.deliveryPartnerId && partnerInfo && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Your Delivery Partner</Text>
                    <View style={styles.partnerCard}>
                        <View style={styles.partnerAvatar}>
                            <Ionicons name="person" size={24} color={Colors.light.primary} />
                        </View>
                        <View style={styles.partnerDetails}>
                            <Text style={styles.partnerName}>{partnerInfo.name}</Text>
                            <Text style={styles.partnerVehicle}>{partnerInfo.vehicleType} • {partnerInfo.vehicleNumber}</Text>
                            <View style={styles.partnerRating}>
                                <Ionicons name="star" size={14} color="#FF9800" />
                                <Text style={styles.partnerRatingText}>{partnerInfo.averageRating?.toFixed(1) || 'New'}</Text>
                            </View>
                        </View>
                        <TouchableOpacity style={styles.callButton} onPress={() => {/* Call functionality */}}>
                            <Ionicons name="call" size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                    
                    {/* Rate Partner UI */}
                    {order.status === 'Delivered' && (
                        <View style={{ marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#eee', alignItems: 'center' }}>
                            <Text style={{ fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 8 }}>
                                {order.deliveryRating ? 'You rated this delivery' : 'Rate your delivery partner'}
                            </Text>
                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <TouchableOpacity 
                                        key={star} 
                                        disabled={!!order.deliveryRating || isSubmittingRating}
                                        onPress={() => openReviewModal(star)}
                                    >
                                        <Ionicons 
                                            name={star <= (order.deliveryRating || rating) ? "star" : "star-outline"} 
                                            size={32} 
                                            color="#FF9800" 
                                        />
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    )}
                    
                    {/* Live Tracking Map */}
                    {partnerInfo.location && (
                        <View style={styles.mapContainer}>
                            <MapView
                                style={styles.map}
                                initialRegion={{
                                    latitude: partnerInfo.location.latitude,
                                    longitude: partnerInfo.location.longitude,
                                    latitudeDelta: 0.05,
                                    longitudeDelta: 0.05,
                                }}
                            >
                                <Marker
                                    coordinate={{
                                        latitude: partnerInfo.location.latitude,
                                        longitude: partnerInfo.location.longitude,
                                    }}
                                    title="Delivery Partner"
                                    description={partnerInfo.name}
                                >
                                    <View style={styles.markerContainer}>
                                        <Ionicons name="bicycle" size={24} color={Colors.light.primary} />
                                    </View>
                                </Marker>
                                {/* Target customer location could go here if we want a full line */}
                            </MapView>
                        </View>
                    )}
                </View>
            )}

            {/* Items */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Items in this Order</Text>
                {order.items && order.items.map((item: any, index: number) => (
                    <View key={index} style={styles.itemRow}>
                        <Image source={{ uri: item.imageUrl }} style={styles.itemImage} resizeMode="contain" />
                        <View style={{ flex: 1 }}>
                            <Text style={styles.itemName}>{item.name}</Text>
                            <Text style={styles.itemMeta}>Qty: {item.quantity} • ₹{item.price}</Text>
                        </View>
                        <Text style={[styles.itemTotal, { flexShrink: 0, marginLeft: 8 }]}>₹{item.price * item.quantity}</Text>
                    </View>
                ))}
            </View>

            {/* Address */}
            {order.address && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Delivery Address</Text>
                    <Text style={styles.addressName}>{order.address.name}</Text>
                    <Text style={styles.addressText}>
                        {order.address.houseNo}, {order.address.street}
                    </Text>
                    <Text style={styles.addressText}>
                        {order.address.city} - {order.address.pincode}
                    </Text>
                    <Text style={styles.addressText}>Phone: {order.address.mobile}</Text>
                </View>
            )}

            {/* Bill Details */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Payment Summary</Text>
                {order.breakdown ? (
                    <>
                        <View style={styles.rowBetween}>
                            <Text style={styles.billLabel}>Item Total</Text>
                            <Text style={styles.billValue}>₹{order.breakdown.itemTotal?.toFixed(2)}</Text>
                        </View>
                        <TouchableOpacity style={styles.rowBetween} onPress={() => setShowTaxBreakdown(!showTaxBreakdown)}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <Text style={styles.billLabel}>GST (12%)</Text>
                                <Ionicons name={showTaxBreakdown ? "chevron-up" : "chevron-down"} size={14} color="#666" style={{ marginLeft: 5 }} />
                            </View>
                            <Text style={styles.billValue}>₹{order.breakdown.gst?.toFixed(2)}</Text>
                        </TouchableOpacity>

                        {showTaxBreakdown && (
                            <View style={{ paddingLeft: 15, marginBottom: 5 }}>
                                <View style={styles.rowBetween}>
                                    <Text style={styles.taxLabel}>CGST (6%)</Text>
                                    <Text style={styles.taxValue}>₹{(order.breakdown.gst / 2).toFixed(2)}</Text>
                                </View>
                                <View style={styles.rowBetween}>
                                    <Text style={styles.taxLabel}>SGST (6%)</Text>
                                    <Text style={styles.taxValue}>₹{(order.breakdown.gst / 2).toFixed(2)}</Text>
                                </View>
                            </View>
                        )}
                        <View style={styles.rowBetween}>
                            <Text style={styles.billLabel}>Delivery Fee</Text>
                            <Text style={styles.billValue}>₹{order.breakdown.deliveryFee?.toFixed(2)}</Text>
                        </View>
                        <View style={styles.rowBetween}>
                            <Text style={styles.billLabel}>Platform Fee</Text>
                            <Text style={styles.billValue}>₹{order.breakdown.platformFee?.toFixed(2)}</Text>
                        </View>
                    </>
                ) : (
                    <View style={styles.rowBetween}>
                        <Text style={styles.billLabel}>Total Amount</Text>
                        <Text style={styles.billValue}>₹{order.totalAmount?.toFixed(2)}</Text>
                    </View>
                )}
                {/* Note: In real app we store fee split in order doc. Assuming included or separate */}
                <View style={[styles.rowBetween, { marginTop: 10, borderTopWidth: 1, borderColor: '#eee', paddingTop: 10 }]}>
                    <Text style={styles.totalLabel}>Grand Total</Text>
                    <Text style={styles.totalValue}>₹{order.totalAmount?.toFixed(2)}</Text>
                </View>
                <Text style={styles.paymentMethod}>Paid via UPI</Text>
            </View>

            <View style={{ height: 30 }} />

            {/* Review Modal */}
            <Modal
                visible={showReviewModal}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowReviewModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Leave a Review</Text>
                        <Text style={styles.modalSubtitle}>How was your delivery experience?</Text>
                        
                        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
                            {[1, 2, 3, 4, 5].map((star) => (
                                <Ionicons 
                                    key={star}
                                    name={star <= tempRating ? "star" : "star-outline"} 
                                    size={36} 
                                    color="#FF9800" 
                                    onPress={() => setTempRating(star)}
                                />
                            ))}
                        </View>

                        <TextInput
                            style={styles.reviewInput}
                            placeholder="Optional: Tell us what went well..."
                            placeholderTextColor="#999"
                            multiline
                            numberOfLines={4}
                            value={reviewMessage}
                            onChangeText={setReviewMessage}
                        />

                        <View style={styles.modalActions}>
                            <TouchableOpacity 
                                style={styles.modalBtnCancel} 
                                onPress={() => {
                                    setShowReviewModal(false);
                                    setTempRating(0);
                                    setReviewMessage('');
                                }}
                            >
                                <Text style={styles.modalBtnCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={styles.modalBtnConfirm} 
                                onPress={handleRatePartner}
                            >
                                <Text style={styles.modalBtnConfirmText}>Submit</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center'
    },
    section: {
        backgroundColor: '#fff',
        marginTop: 10,
        padding: 15,
        elevation: 1
    },
    rowBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 5
    },
    rowWrap: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        flexWrap: 'wrap',
        marginBottom: 5,
        gap: 8,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 15
    },
    orderId: {
        fontSize: Platform.OS === 'android' ? 14 : 16,
        fontWeight: 'bold',
        color: '#333',
        flex: 1,
        flexShrink: 1,
        marginRight: 8,
    },
    date: {
        fontSize: 12,
        color: '#888',
        flexShrink: 0,
        includeFontPadding: false,
        lineHeight: 16,
    },
    seller: {
        fontSize: 14,
        color: '#666',
        marginTop: 5
    },
    status: {
        marginTop: 5,
        fontWeight: '600',
        fontSize: 14
    },
    stepperContainer: {
        paddingLeft: 10
    },
    stepRow: {
        flexDirection: 'row',
        paddingBottom: 25 // increased spacing
    },
    stepIndicator: {
        alignItems: 'center',
        marginRight: 15
    },
    circle: {
        width: 20,
        borderWidth: 1,
        borderColor: '#eee',
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center'
    },
    pinContainer: {
        backgroundColor: '#f0fdf4',
        borderWidth: 1,
        borderColor: '#bbf7d0',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
    },
    pinLabel: {
        fontSize: 14,
        color: '#166534',
        marginBottom: 8,
        fontWeight: '600'
    },
    pinValue: {
        fontSize: 32,
        fontWeight: 'bold',
        color: '#15803d',
        letterSpacing: 8,
    },
    pinHelpText: {
        fontSize: 12,
        color: '#166534',
        marginTop: 8,
        opacity: 0.8
    },
    partnerCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0'
    },
    partnerAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#e0e7ff',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16
    },
    partnerDetails: {
        flex: 1
    },
    partnerName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b'
    },
    partnerVehicle: {
        fontSize: 13,
        color: '#64748b',
        marginTop: 2
    },
    partnerRating: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4
    },
    partnerRatingText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#f59e0b',
        marginLeft: 4
    },
    callButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: Colors.light.primary,
        justifyContent: 'center',
        alignItems: 'center'
    },
    mapContainer: {
        height: 200,
        marginTop: 16,
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#e2e8f0'
    },
    map: {
        width: '100%',
        height: '100%'
    },
    markerContainer: {
        backgroundColor: '#fff',
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: Colors.light.primary,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    circleActive: {
        backgroundColor: Colors.light.primary
    },
    line: {
        width: 2,
        flex: 1, // Stretch to fill space to next circle
        backgroundColor: '#ddd',
        position: 'absolute',
        top: 20,
        bottom: -25 // extend to next step
    },
    lineActive: {
        backgroundColor: Colors.light.primary
    },
    stepContent: {
        flex: 1,
        justifyContent: 'center',
        marginTop: -5 // align with circle
    },
    stepText: {
        fontSize: 14,
        color: '#888'
    },
    stepTextActive: {
        color: '#333',
        fontWeight: '600'
    },
    currentLabel: {
        fontSize: 10,
        color: Colors.light.primary,
        marginTop: 2
    },
    itemRow: {
        flexDirection: 'row',
        marginBottom: 15,
        alignItems: 'center'
    },
    itemImage: {
        width: 50,
        height: 50,
        borderRadius: 5,
        backgroundColor: '#eee',
        marginRight: 10
    },
    itemName: {
        fontSize: 14,
        color: '#333',
        fontWeight: '500'
    },
    itemMeta: {
        fontSize: 12,
        color: '#888'
    },
    itemTotal: {
        fontWeight: '600',
        color: '#333'
    },
    addressName: {
        fontWeight: '600',
        fontSize: 14,
        marginBottom: 2
    },
    addressText: {
        fontSize: 14,
        color: '#555',
        marginBottom: 2
    },
    billLabel: {
        color: '#666',
        fontSize: 14
    },
    billValue: {
        fontSize: 14,
        color: '#333'
    },
    totalLabel: {
        fontWeight: 'bold',
        fontSize: 16
    },
    totalValue: {
        fontWeight: 'bold',
        fontSize: 16,
        color: Colors.light.primary
    },
    paymentMethod: {
        marginTop: 10,
        fontSize: 12,
        color: '#888',
        textAlign: 'right'
    },
    etaText: {
        marginTop: 5,
        fontSize: 14,
        color: '#ff6600',
        fontWeight: '500'
    },
    taxLabel: {
        fontSize: 12,
        color: '#888'
    },
    taxValue: {
        fontSize: 12,
        color: '#666'
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 24,
        width: '100%',
        alignItems: 'center',
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 8,
    },
    modalSubtitle: {
        fontSize: 14,
        color: '#666',
        textAlign: 'center',
        marginBottom: 20,
    },
    reviewInput: {
        backgroundColor: '#F5F5F5',
        borderRadius: 12,
        padding: 16,
        width: '100%',
        height: 100,
        textAlignVertical: 'top',
        marginBottom: 24,
        fontSize: 14,
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        gap: 12,
    },
    modalBtnCancel: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 8,
        backgroundColor: '#F5F5F5',
        alignItems: 'center',
    },
    modalBtnCancelText: {
        color: '#333',
        fontWeight: 'bold',
        fontSize: 16,
    },
    modalBtnConfirm: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 8,
        backgroundColor: Colors.light.primary,
        alignItems: 'center',
    },
    modalBtnConfirmText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    }
});
