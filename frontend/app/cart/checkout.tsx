import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    Platform,
    Image
} from 'react-native';
import { useRouter, useNavigation, useFocusEffect } from 'expo-router';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { Colors } from '@/constants/Colors';
import BackButton from '@/components/BackButton';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { calculateDeliveryWindow, calculateTravelDuration } from '../../utils/delivery';
import { getDistance } from 'geolib';

export default function Checkout() {
    const navigation = useNavigation();
    const router = useRouter();
    const { currentUser } = useAuth();
    const insets = useSafeAreaInsets();

    const [cartItems, setCartItems] = useState<any[]>([]);
    const [addresses, setAddresses] = useState<any[]>([]);
    const [selectedAddress, setSelectedAddress] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [paymentMethod, setPaymentMethod] = useState('UPI'); // UPI, Card, COD
    const [userLoc, setUserLoc] = useState<any>(null); // To store user location for distance calc
    const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
    const [showGSTBreakdown, setShowGSTBreakdown] = useState(false);

    // Fees
    // CONSTANTS defined inside render to depend on groupedItems


    useEffect(() => {
        navigation.setOptions({
            headerTitle: 'Checkout',
            headerTitleAlign: 'center',
            headerShown: true,
            headerStyle: { backgroundColor: '#fff' },
            headerTitleStyle: { color: Colors.light.primary, fontWeight: '600', fontSize: 18 },
        });
    }, [navigation]);

    useFocusEffect(
        React.useCallback(() => {
            fetchData();
        }, [currentUser])
    );

    const fetchData = async () => {
        if (!currentUser) return;
        setLoading(true);
        try {
            // 0. Fetch User Location for Distance Calc fallback
            const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
            if (userDoc.exists()) {
                const uData = userDoc.data();
                if (uData.location) setUserLoc(uData.location);
            }

            // 1. Fetch Addresses
            const addressSnap = await getDocs(
                collection(db, 'users', currentUser.uid, 'addresses')
            );
            const addressList = addressSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
            setAddresses(addressList);
            if (addressList.length > 0) {
                // Default to first or one marked as default (if exists)
                setSelectedAddress(addressList[0]);
            }

            // 2. Fetch Cart Items
            const cartSnap = await getDocs(collection(db, 'users', currentUser.uid, 'cart'));
            const items = [];

            const categoriesList = [
                'Ayurvedic Products', 'Diabetic Care', 'Fitness Supplements', 
                'Health Foods', 'Homeopathy Care', 'Medicines', 
                'Skin Care', 'Sports Nutrition'
            ];

            for (const cartDoc of cartSnap.docs) {
                const cartData = cartDoc.data();
                const medicineId = cartData.medicineId || cartData.id;
                
                let productData = null;
                let productSnap = null;

                // 1. Try with category if available
                if (cartData.category) {
                    const productRef = doc(db, 'medicines', 'categories', cartData.category, medicineId);
                    productSnap = await getDoc(productRef);
                    if (productSnap.exists()) productData = productSnap.data();
                }

                // 2. Fallback to root medicines (legacy)
                if (!productData) {
                    const productRef = doc(db, 'medicines', medicineId);
                    productSnap = await getDoc(productRef);
                    if (productSnap.exists()) productData = productSnap.data();
                }

                // 3. Extreme Fallback: Search all categories
                if (!productData) {
                    for (const cat of categoriesList) {
                        const catRef = doc(db, 'medicines', 'categories', cat, medicineId);
                        const catSnap = await getDoc(catRef);
                        if (catSnap.exists()) {
                            productData = catSnap.data();
                            break;
                        }
                    }
                }

                if (productData) {
                    // Fetch Seller & Price details
                    let finalPrice = productData.mrp || 100; // Use default if mrp missing
                    let sellerLocation = null;

                    if (cartData.sellerid) {
                        // We need to fetch seller location to calc distance
                        const sellerDoc = await getDoc(doc(db, 'pharmacies', cartData.sellerid));
                        if (sellerDoc.exists()) {
                            sellerLocation = sellerDoc.data().coordinates;
                            productData.pharmacyName = sellerDoc.data().name || sellerDoc.data().pharmacyName || cartData.sellerid;
                        }

                        // Fetch specific price from inventory
                        const sellerProductRef = doc(db, 'pharmacies', cartData.sellerid, 'inventory', medicineId);
                        const sellerProductSnap = await getDoc(sellerProductRef);
                        if (sellerProductSnap.exists()) {
                            finalPrice = sellerProductSnap.data().price;
                        }
                    }

                    items.push({
                        ...productData,
                        ...cartData,
                        cartId: cartDoc.id,
                        price: finalPrice,
                        originalPrice: productData.mrp || 100,
                        sellerLocation: sellerLocation
                    });
                }
            }
            setCartItems(items);
            // Select all by default
            setSelectedItemIds(new Set(items.map(i => i.cartId)));
        } catch (e) {
            console.error('Error fetching checkout data:', e);
            Alert.alert('Error', 'Failed to load checkout details');
        } finally {
            setLoading(false);
        }
    };

    // Filter items for calculation
    const selectedItemsList = cartItems.filter(item => selectedItemIds.has(item.cartId));

    // Group items by Seller for display
    const groupedItems = cartItems.reduce((acc: any, item: any) => {
        const sellerId = item.sellerid || 'Unknown Seller';
        if (!acc[sellerId]) acc[sellerId] = [];
        acc[sellerId].push(item);
        return acc;
    }, {});

    // For fee calculation, we only count sellers who have at least one selected item
    const usedSellers = new Set(selectedItemsList.map(i => i.sellerid));
    const numSellers = usedSellers.size || 0;

    // Calculate Totals based on SELECTED items
    const itemTotal = selectedItemsList.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    const DELIVERY_FEE = 40 * numSellers;
    const PLATFORM_FEE = selectedItemsList.length > 0 ? 5 : 0;
    const GST_RATE = 0.12;

    const gstAmount = itemTotal * GST_RATE;
    const grandTotal = itemTotal + gstAmount + DELIVERY_FEE + PLATFORM_FEE;

    const toggleSelection = (cartId: string) => {
        const newSet = new Set(selectedItemIds);
        if (newSet.has(cartId)) {
            newSet.delete(cartId);
        } else {
            newSet.add(cartId);
        }
        setSelectedItemIds(newSet);
    };

    const handlePay = () => {
        if (!selectedAddress) {
            Alert.alert('Address Required', 'Please select a delivery address');
            return;
        }

        if (selectedItemsList.length === 0) {
            Alert.alert('No Items Selected', 'Please select at least one item to proceed.');
            return;
        }

        // Group only selected items for order creation
        const groupedSelectedItems = selectedItemsList.reduce((acc: any, item: any) => {
            const sellerId = item.sellerid || 'Unknown Seller';
            if (!acc[sellerId]) acc[sellerId] = [];
            acc[sellerId].push(item);
            return acc;
        }, {});

        router.push({
            pathname: '/cart/payment',
            params: {
                totalAmount: grandTotal,
                items: JSON.stringify(selectedItemsList),
                address: JSON.stringify(selectedAddress),
                groupedItems: JSON.stringify(groupedSelectedItems),
                fees: JSON.stringify({
                    deliveryFee: DELIVERY_FEE,
                    platformFee: PLATFORM_FEE,
                    gst: gstAmount
                })
            }
        });
    };

    const getDeliveryTimeForGroup = (items: any[]) => {
        if (!items || items.length === 0) return 'Calculating...';

        const sellerLoc = items[0].sellerLocation;
        const userLocation = userLoc;

        let distanceKm = 10; // Default fallback distance 10km as per requirement
        if (sellerLoc && userLocation) {
            const distMeters = getDistance(
                { latitude: userLocation.latitude, longitude: userLocation.longitude },
                { latitude: sellerLoc.latitude, longitude: sellerLoc.longitude }
            );
            distanceKm = distMeters / 1000;
        }

        const travelTime = calculateTravelDuration(distanceKm);
        const window = calculateDeliveryWindow(travelTime);
        return `Est. Delivery: ${window.formatted} (${travelTime + 3 + 2} mins)`;
    };

    if (loading) {
        return <View style={styles.center}><ActivityIndicator size="large" color={Colors.light.primary} /></View>;
    }

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>

                {/* 1. Address Section */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Delivery Address</Text>
                        <TouchableOpacity onPress={() => router.push(addresses.length > 0 ? '/profile/ManageAddress' : '/profile/AddAddress')}>
                            <Text style={styles.changeText}>{addresses.length > 0 ? 'Change' : 'Add'}</Text>
                        </TouchableOpacity>
                    </View>

                    {addresses.length === 0 ? (
                        <TouchableOpacity
                            style={styles.addAddressBtn}
                        onPress={() => router.push('/profile/AddAddress')}
                        >
                            <Text>+ Add New Address</Text>
                        </TouchableOpacity>
                    ) : (selectedAddress &&
                        <View style={styles.selectedAddressCard}>
                            <View style={styles.addressRow}>
                                <Ionicons name="location-outline" size={20} color={Colors.light.primary} />
                                <Text style={styles.addressType}>{selectedAddress.type || 'Home'}</Text>
                            </View>
                            <Text style={styles.addressText}>
                                {selectedAddress.name}, {selectedAddress.houseNo}, {selectedAddress.street}, {selectedAddress.city} - {selectedAddress.pincode}
                            </Text>
                            <Text style={styles.addressMobile}>Phone: {selectedAddress.mobile}</Text>
                        </View>
                    )}
                </View>

                {/* 2. Order Items (Grouped) */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Order Items</Text>
                    {Object.keys(groupedItems).map((sellerId) => (
                        <View key={sellerId} style={styles.sellerGroup}>
                            <View style={styles.sellerHeader}>
                                <MaterialIcons name="storefront" size={20} color="#555" />
                                <Text style={styles.sellerName}>Seller ID: {sellerId}</Text>
                            </View>
                            {/* Realistic Delivery Time */}
                            <Text style={styles.deliveryTime}>
                                {selectedAddress ? getDeliveryTimeForGroup(groupedItems[sellerId]) : 'Select Address to view ETA'}
                            </Text>

                            {groupedItems[sellerId].map((item: any, index: number) => (
                                <View key={index} style={styles.itemRow}>
                                    <Image source={{ uri: item.imageUrl }} style={styles.itemImage} resizeMode="contain" />
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                                        <Text style={styles.itemRef}>Qty: {item.quantity}</Text>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 6 }}>
                                            <Text style={styles.itemPrice}>₹{item.price * item.quantity}</Text>
                                            <TouchableOpacity
                                                onPress={() => toggleSelection(item.cartId)}
                                                style={{
                                                    padding: 4,
                                                    marginRight: Platform.OS === 'ios' ? 12 : 5
                                                }}
                                            >
                                                <Ionicons
                                                    name={selectedItemIds.has(item.cartId) ? "checkbox" : "square-outline"}
                                                    size={22}
                                                    color={Colors.light.primary}
                                                />
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            ))}
                        </View>
                    ))}
                </View>

                {/* 3. Payment Options */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Payment Method</Text>
                    {['UPI', 'Card', 'Cash on Delivery'].map((method) => (
                        <TouchableOpacity
                            key={method}
                            style={styles.paymentOption}
                            onPress={() => setPaymentMethod(method)}
                        >
                            <View style={styles.radioCircle}>
                                {paymentMethod === method && <View style={styles.selectedRb} />}
                            </View>
                            <Text style={styles.paymentText}>{method}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* 4. Bill Summary */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Bill Details</Text>
                    <View style={styles.billRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.billLabel}>Item Total</Text>
                        </View>
                        <Text style={styles.billValue}>₹{itemTotal.toFixed(2)}</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.billRow}
                        onPress={() => setShowGSTBreakdown(!showGSTBreakdown)}
                        activeOpacity={0.7}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={styles.billLabel}>GST (12%) </Text>
                            <Ionicons
                                name={showGSTBreakdown ? "chevron-up" : "chevron-down"}
                                size={14}
                                color="#666"
                            />
                        </View>
                        <Text style={styles.billValue}>₹{gstAmount.toFixed(2)}</Text>
                    </TouchableOpacity>
                    {showGSTBreakdown && (
                        <View style={{ paddingLeft: 20, marginBottom: 10 }}>
                            <View style={styles.billRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.subBillLabel}>CGST (6%)</Text>
                                </View>
                                <Text style={styles.subBillValue}>₹{(gstAmount / 2).toFixed(2)}</Text>
                            </View>
                            <View style={styles.billRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.subBillLabel}>SGST (6%)</Text>
                                </View>
                                <Text style={styles.subBillValue}>₹{(gstAmount / 2).toFixed(2)}</Text>
                            </View>
                        </View>
                    )}
                    <View style={styles.billRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.billLabel}>Delivery Fee {numSellers > 1 ? `(${numSellers} items)` : ''}</Text>
                        </View>
                        <Text style={styles.billValue}>₹{DELIVERY_FEE.toFixed(2)}</Text>
                    </View>
                    <View style={styles.billRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.billLabel}>Platform Fee</Text>
                        </View>
                        <Text style={styles.billValue}>₹{PLATFORM_FEE.toFixed(2)}</Text>
                    </View>
                    <View style={[styles.billRow, { borderTopWidth: 1, borderColor: '#eee', paddingTop: 10, marginTop: 5 }]}>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.billLabel, { fontWeight: 'bold' }]}>To Pay</Text>
                        </View>
                        <Text style={[styles.billValue, { fontWeight: 'bold', fontSize: 18 }]}>₹{grandTotal.toFixed(2)}</Text>
                    </View>
                </View>

            </ScrollView>

            {/* Bottom Payment Bar with Safe Area */}
            <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 15 }]}>
                <View>
                    <Text style={styles.totalLabel}>Grand Total</Text>
                    <Text style={styles.totalAmount}>₹{grandTotal.toFixed(2)}</Text>
                </View>
                <TouchableOpacity style={styles.payButton} onPress={handlePay}>
                    <Text style={styles.payButtonText}>Pay Now</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    section: {
        backgroundColor: '#fff',
        marginTop: 10,
        padding: 15,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#333',
        marginBottom: 10,
    },
    changeText: {
        color: Colors.light.primary,
        fontSize: 14,
        fontWeight: '600',
    },
    addAddressBtn: {
        padding: 15,
        borderWidth: 1,
        borderColor: Colors.light.primary,
        borderRadius: 8,
        alignItems: 'center'
    },
    selectedAddressCard: {
        padding: 10,
        borderWidth: 1,
        borderColor: '#eee',
        borderRadius: 8
    },
    addressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 5
    },
    addressType: {
        fontWeight: '600',
        marginLeft: 5,
        color: '#333'
    },
    addressText: {
        color: '#666',
        marginBottom: 5
    },
    addressMobile: {
        color: '#333',
        fontWeight: '500'
    },
    sellerGroup: {
        marginBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        paddingBottom: 15
    },
    sellerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 5
    },
    sellerName: {
        fontWeight: '600',
        marginLeft: 5,
        fontSize: 14
    },
    deliveryTime: {
        color: '#28a745',
        fontSize: 12,
        marginBottom: 10,
        marginLeft: 25,
        fontWeight: '600'
    },
    itemRow: {
        flexDirection: 'row',
        marginBottom: 10
    },
    itemImage: {
        width: 50,
        height: 50,
        marginRight: 10,
        backgroundColor: '#f0f0f0',
        borderRadius: 4
    },
    itemName: {
        fontSize: 14,
        color: '#333'
    },
    itemRef: {
        fontSize: 12,
        color: '#888',
        marginVertical: 2
    },
    itemPrice: {
        fontWeight: '600',
        color: '#333'
    },
    paymentOption: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0'
    },
    radioCircle: {
        height: 20,
        width: 20,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: Colors.light.primary,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10
    },
    selectedRb: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: Colors.light.primary,
    },
    paymentText: {
        fontSize: 15,
        color: '#333',
        flex: 1, // Ensure it takes available space
        flexWrap: 'wrap', // Wrap if needed
    },
    billRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
        alignItems: 'center'
    },
    billLabel: {
        color: '#666',
        fontSize: 14,
    },
    billValue: {
        color: '#333',
        fontSize: 14,
        marginLeft: 10,
        textAlign: 'right',
        minWidth: 80
    },
    bottomBar: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#fff',
        paddingHorizontal: 15,
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: '#eee',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        elevation: 10,
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: -3,
        },
        shadowOpacity: 0.1,
        shadowRadius: 3,
    },
    totalLabel: {
        fontSize: 12,
        color: '#888'
    },
    totalAmount: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333'
    },
    payButton: {
        backgroundColor: Colors.light.primary,
        paddingVertical: 12,
        paddingHorizontal: 30,
        borderRadius: 8
    },
    payButtonText: {
        color: '#fff',
        fontWeight: '600',
        fontSize: 16
    },
    subBillLabel: {
        color: '#888',
        fontSize: 12,
    },
    subBillValue: {
        color: '#666',
        fontSize: 12,
        marginLeft: 10,
        textAlign: 'right',
        minWidth: 80
    }
});
