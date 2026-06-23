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
import { collection, getDocs, doc, getDoc, query, where } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { Colors } from '@/constants/Colors';
import BackButton from '@/components/BackButton';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { calculateDeliveryWindow, calculateTravelDuration } from '../../utils/delivery';
import { getDistance } from 'geolib';
import ConfettiCannon from 'react-native-confetti-cannon';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
    const [ocrResult, setOcrResult] = useState<{ status: 'approved' | 'needs_review', score: number, text?: string, medicines_found?: string[], doctor_name?: string, date?: string } | null>(null);
    const [userLoc, setUserLoc] = useState<any>(null); // To store user location for distance calc
    const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
    const [showGSTBreakdown, setShowGSTBreakdown] = useState(false);
    const [areaDeliveryFee, setAreaDeliveryFee] = useState(40); // Default fallback
    const [minOrderAmount, setMinOrderAmount] = useState(99);
    const [freeDeliveryAbove, setFreeDeliveryAbove] = useState(800);
    const [prescriptionUrl, setPrescriptionUrl] = useState<string | null>(null);
    const [prescriptionUploading, setPrescriptionUploading] = useState(false);
    const [currentTime, setCurrentTime] = useState(Date.now());

    // 1. ETA Timer
    useEffect(() => {
        const interval = setInterval(() => setCurrentTime(Date.now()), 15000);
        return () => clearInterval(interval);
    }, []);

    // 2. Load Rx Cache
    useEffect(() => {
        const loadCache = async () => {
            try {
                const cachedStr = await AsyncStorage.getItem('checkout_rx_cache');
                if (cachedStr) {
                    const parsed = JSON.parse(cachedStr);
                    const now = Date.now();
                    // 7 minutes expiry
                    if (now - parsed.timestamp < 7 * 60000) {
                        setPrescriptionUrl(parsed.url);
                        setOcrResult(parsed.ocrResult);
                        if (parsed.ocrResult?.status === 'needs_review') {
                            setPaymentMethod('Cash on Delivery');
                        }
                    } else {
                        await AsyncStorage.removeItem('checkout_rx_cache');
                    }
                }
            } catch (e) {
                // ignore
            }
        };
        loadCache();
    }, []);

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
            const userDoc = await getDoc(doc(db, 'customers', currentUser.uid));
            if (userDoc.exists()) {
                const uData = userDoc.data();
                if (uData.location) setUserLoc(uData.location);
            }

            // 0.5 Fetch Global Settings
            try {
                const settingsDoc = await getDoc(doc(db, 'settings', 'global'));
                if (settingsDoc.exists()) {
                    const sData = settingsDoc.data();
                    if (sData.minimumOrderAmount !== undefined) setMinOrderAmount(Number(sData.minimumOrderAmount));
                    if (sData.freeDeliveryAbove !== undefined) setFreeDeliveryAbove(Number(sData.freeDeliveryAbove));
                }
            } catch(e) {
                console.error('Error fetching global settings', e);
            }

            // 1. Fetch Addresses
            const addressSnap = await getDocs(
                collection(db, 'customers', currentUser.uid, 'addresses')
            );
            const addressList = addressSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
            setAddresses(addressList);
            if (addressList.length > 0) {
                // Default to first or one marked as default (if exists)
                const addr = addressList.find((a: any) => a.isDefault) || 
                             addressList.find((a: any) => a.type?.toLowerCase() === 'home') || 
                             addressList[0];
                setSelectedAddress(addr);
                fetchDeliveryFeeForAddress(addr);
            }

            // 2. Fetch Cart Items
            const cartSnap = await getDocs(collection(db, 'customers', currentUser.uid, 'cart'));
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

                const productRef = doc(db, 'medicines', medicineId);
                productSnap = await getDoc(productRef);
                if (productSnap.exists()) productData = productSnap.data();

                if (productData) {
                    // Fetch Seller & Price details
                    let finalPrice = productData.mrp || 100; // Use default if mrp missing
                    let sellerLocation = null;

                    if (cartData.sellerid) {
                        // We need to fetch seller location to calc distance
                        const sellerDoc = await getDoc(doc(db, 'pharmacies', cartData.sellerid));
                        if (sellerDoc.exists()) {
                            sellerLocation = sellerDoc.data().coordinates;
                            productData.pharmacyName = sellerDoc.data().name || cartData.sellerid;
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

    const fetchDeliveryFeeForAddress = async (addr: any) => {
        if (!addr || !addr.pincode) return;
        try {
            const areaSnap = await getDocs(collection(db, 'serviceAreas'));
            const matchingArea = areaSnap.docs.find(doc => {
                const areaData = doc.data();
                if (areaData.isActive === false) return false;
                const pList = areaData.pincode ? String(areaData.pincode).split(',').map(p => p.trim()) : [];
                return pList.includes(String(addr.pincode));
            });

            if (matchingArea) {
                const areaData = matchingArea.data();
                if (areaData.deliveryFee !== undefined) {
                    setAreaDeliveryFee(Number(areaData.deliveryFee));
                    return;
                }
            }
            // If no area found, default to 40
            setAreaDeliveryFee(40);
        } catch (e) {
            console.error("Error fetching service area fee", e);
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

    const isFreeDelivery = itemTotal >= freeDeliveryAbove;
    const isBelowMinOrder = itemTotal < minOrderAmount && itemTotal > 0;

    const DELIVERY_FEE = isFreeDelivery ? 0 : (areaDeliveryFee * numSellers);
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

    const hasPrescriptionRequired = selectedItemsList.some(item => item.requiresPrescription === true || item.requiresPrescription === 'true');

    const uploadPrescriptionFromSource = async (source: 'camera' | 'gallery') => {
        let result;
        if (source === 'camera') {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Denied', 'Camera access is required to take a photo.');
                return;
            }
            result = await ImagePicker.launchCameraAsync({
                allowsEditing: true,
                quality: 0.7,
            });
        } else {
            result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                quality: 0.7,
            });
        }

        if (!result.canceled && result.assets && result.assets.length > 0) {
            setPrescriptionUploading(true);
            try {
                const uri = result.assets[0].uri;
                const filename = uri.split('/').pop() || 'prescription.jpg';

                // Use FormData — same approach as the camera screen, works 100% in React Native
                const formData = new FormData();
                formData.append('image', { uri, name: filename, type: 'image/jpeg' } as any);
                formData.append('userId', currentUser?.uid || 'unknown');
                formData.append('cartMedicines', selectedItemsList.map((item: any) => item.name).join(', '));

                const response = await fetch('https://quickmeds-l0dz.onrender.com/upload-prescription', {
                    method: 'POST',
                    body: formData,
                });

                const data = await response.json();
                if (!data.success) throw new Error(data.message || 'Upload failed');

                setPrescriptionUrl(data.url);

                // Use the real Gemini Vision OCR result from the backend — save ALL fields
                let finalOcrResult: { status: 'approved' | 'needs_review', score: number, text?: string, medicines_found?: string[], doctor_name?: string, date?: string } = { status: 'needs_review', score: 0, text: '' };
                if (data.ocrResult) {
                    finalOcrResult = {
                        status: data.ocrResult.status,
                        score: data.ocrResult.score,
                        text: data.ocrResult.text,
                        medicines_found: data.ocrResult.medicines_found || [],
                        doctor_name: data.ocrResult.doctor_name || '',
                        date: data.ocrResult.date || ''
                    };
                }
                
                setOcrResult(finalOcrResult);
                if (finalOcrResult.status === 'needs_review') {
                    setPaymentMethod('Cash on Delivery');
                }

                AsyncStorage.setItem('checkout_rx_cache', JSON.stringify({
                    url: data.url,
                    ocrResult: finalOcrResult,
                    timestamp: Date.now()
                })).catch(() => {});
                
                setPrescriptionUploading(false);

            } catch (e: any) {
                // We use console.warn instead of console.error so it doesn't trigger the red error screen in Expo Dev Mode
                console.warn('Prescription upload rejected/failed', e.message);
                Alert.alert('Invalid Document', `Please upload a valid prescription image.\n\nReason: ${e.message || 'Could not process image'}`);
                setPrescriptionUploading(false);
            }
        }
    };

    const pickAndUploadPrescription = () => {
        Alert.alert(
            'Upload Prescription',
            'Choose how you want to provide your prescription',
            [
                { text: 'Take Photo', onPress: () => uploadPrescriptionFromSource('camera') },
                { text: 'Choose from Gallery', onPress: () => uploadPrescriptionFromSource('gallery') },
                { text: 'Cancel', style: 'cancel' },
            ],
            { cancelable: true }
        );
    };

    const handlePay = () => {
        if (isBelowMinOrder) {
            Alert.alert('Minimum Order Required', `Please add items worth ₹${(minOrderAmount - itemTotal).toFixed(2)} more to place your order.`);
            return;
        }

        if (!selectedAddress) {
            Alert.alert('Address Required', 'Please select a delivery address');
            return;
        }

        if (selectedItemsList.length === 0) {
            Alert.alert('No Items Selected', 'Please select at least one item to proceed.');
            return;
        }

        if (hasPrescriptionRequired && !prescriptionUrl) {
            Alert.alert('Prescription Required', 'One or more selected medicines require a prescription. Please upload it to proceed.');
            return;
        }

        // Group only selected items for order creation
        const groupedSelectedItems = selectedItemsList.reduce((acc: any, item: any) => {
            const sellerId = item.sellerid || 'Unknown Seller';
            if (!acc[sellerId]) acc[sellerId] = [];
            acc[sellerId].push(item);
            return acc;
        }, {});

        // Compute a LOCKED delivery window PER SELLER so every order stores the same ETA
        // that was displayed to the user in the checkout screen.
        const perSellerLockedWindows: Record<string, { formatted: string; minISO: string; maxISO: string; isFallback?: boolean }> = {};
        for (const sellerId of Object.keys(groupedSelectedItems)) {
            const sellerItems = groupedSelectedItems[sellerId];
            const sellerLoc = sellerItems[0]?.sellerLocation;
            let dKm = 10;
            let isFallback = false;
            const userLocation = selectedAddress?.location;
            if (sellerLoc && userLocation) {
                const dMeters = getDistance(
                    { latitude: userLocation.latitude, longitude: userLocation.longitude },
                    { latitude: sellerLoc.latitude, longitude: sellerLoc.longitude }
                );
                dKm = dMeters / 1000;
            } else {
                isFallback = true;
            }
            const tt = calculateTravelDuration(dKm);
            const win = calculateDeliveryWindow(tt);
            perSellerLockedWindows[sellerId] = {
                formatted: win.formatted,
                minISO: win.minTime.toISOString(),
                maxISO: win.maxTime.toISOString(),
                isFallback
            };
        }

        // Clear the cached prescription now that we are placing the order
        AsyncStorage.removeItem('checkout_rx_cache').catch(() => {});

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
                }),
                // Pass per-seller locked windows so payment.tsx uses exact checkout ETAs
                perSellerLockedWindows: JSON.stringify(perSellerLockedWindows),
                prescriptionUrl: prescriptionUrl || '',
                requiresPrescription: hasPrescriptionRequired ? 'true' : 'false',
                ocrStatus: ocrResult?.status || '',
                ocrConfidence: String(ocrResult?.score || 0),
                ocrText: ocrResult?.text || '',
                ocrMedicinesFound: JSON.stringify(ocrResult?.medicines_found || []),
                ocrDoctorName: ocrResult?.doctor_name || '',
                ocrDate: ocrResult?.date || '',
                cartMedicines: JSON.stringify(selectedItemsList.map((item: any) => item.name)),
                paymentMethod: paymentMethod
            }
        });
    };

    const getDeliveryTimeForGroup = (items: any[]) => {
        if (!items || items.length === 0) return { text: 'Calculating...', isFallback: false };

        const sellerLoc = items[0].sellerLocation;
        const userLocation = selectedAddress?.location;

        let distanceKm = 10; // Default fallback distance 10km as per requirement
        let isFallback = false;

        if (sellerLoc && userLocation) {
            const distMeters = getDistance(
                { latitude: userLocation.latitude, longitude: userLocation.longitude },
                { latitude: sellerLoc.latitude, longitude: sellerLoc.longitude }
            );
            distanceKm = distMeters / 1000;
        } else {
            isFallback = true;
        }

        const travelTime = calculateTravelDuration(distanceKm);
        const window = calculateDeliveryWindow(travelTime);
        return { text: `Est. Delivery: ${window.formatted}`, isFallback };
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
                                <Text style={styles.sellerName}>{groupedItems[sellerId][0]?.pharmacyName || 'QuickMeds Pharmacy'}</Text>
                            </View>
                            {/* Realistic Delivery Time */}
                            <Text style={styles.deliveryTime}>
                                {selectedAddress ? getDeliveryTimeForGroup(groupedItems[sellerId]).text : 'Select Address to view ETA'}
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

                {/* Prescription Upload Section */}
                {hasPrescriptionRequired && (
                    <View style={styles.section}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                            <Ionicons name="document-text-outline" size={20} color="#d32f2f" style={{ marginRight: 8 }} />
                            <Text style={[styles.sectionTitle, { marginBottom: 0, color: '#d32f2f' }]}>Prescription Required</Text>
                        </View>
                        <Text style={{ fontSize: 13, color: '#666', marginBottom: 15 }}>
                            One or more medicines in your cart require a valid prescription. Our pharmacists will verify it.
                        </Text>
                        
                        {prescriptionUrl && ocrResult ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: ocrResult.status === 'approved' ? '#e8f5e9' : '#fff3e0', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: ocrResult.status === 'approved' ? '#c8e6c9' : '#ffe0b2' }}>
                                <Ionicons name={ocrResult.status === 'approved' ? "checkmark-circle" : "warning"} size={24} color={ocrResult.status === 'approved' ? "green" : "#f57c00"} style={{ marginRight: 10 }} />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: ocrResult.status === 'approved' ? 'green' : '#f57c00', fontWeight: 'bold' }}>
                                        {ocrResult.status === 'approved' ? 'Verified Successfully' : 'Needs Pharmacist Review'}
                                    </Text>
                                    <Text style={{ fontSize: 11, color: '#666', marginTop: 2 }}>
                                        {ocrResult.status === 'approved' 
                                            ? `Prescription matches required medicines.` 
                                            : `To avoid refund delays, online payment is disabled until verified. Please proceed with Cash on Delivery.`}
                                    </Text>
                                </View>
                                <TouchableOpacity onPress={() => {
                                    // Clear the old result first so the upload box appears with scanning animation
                                    setPrescriptionUrl(null);
                                    setOcrResult(null);
                                    // Small delay so state updates before the picker opens
                                    setTimeout(() => pickAndUploadPrescription(), 100);
                                }}>
                                    <Text style={{ color: Colors.light.primary, fontWeight: 'bold', fontSize: 13 }}>Change</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <TouchableOpacity 
                                style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: Colors.light.primary, borderStyle: 'dashed', padding: 20, borderRadius: 8, alignItems: 'center' }}
                                onPress={pickAndUploadPrescription}
                                disabled={prescriptionUploading}
                            >
                                {prescriptionUploading ? (
                                    <>
                                        <ActivityIndicator size="small" color={Colors.light.primary} style={{ marginBottom: 10 }} />
                                        <Text style={{ color: Colors.light.primary, fontWeight: 'bold' }}>Scanning Prescription...</Text>
                                        <Text style={{ fontSize: 11, color: '#888', marginTop: 5, textAlign: 'center', paddingHorizontal: 10 }}>
                                            Please stay on this page until the scan is complete, or you will need to scan it again.
                                        </Text>
                                    </>
                                ) : (
                                    <>
                                        <Ionicons name="cloud-upload-outline" size={32} color={Colors.light.primary} style={{ marginBottom: 10 }} />
                                        <Text style={{ color: Colors.light.primary, fontWeight: 'bold' }}>Upload Prescription</Text>
                                        <Text style={{ fontSize: 11, color: '#888', marginTop: 5 }}>(Camera or Gallery)</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        )}
                    </View>
                )}

                {/* 3. Payment Options */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Payment Method</Text>
                    {['UPI', 'Card', 'Cash on Delivery'].map((method) => {
                        const isDisabled = ocrResult?.status === 'needs_review' && method !== 'Cash on Delivery';
                        return (
                            <TouchableOpacity
                                key={method}
                                style={[styles.paymentOption, isDisabled && { opacity: 0.5 }]}
                                onPress={() => !isDisabled && setPaymentMethod(method)}
                                disabled={isDisabled}
                            >
                                <View style={styles.radioCircle}>
                                    {paymentMethod === method && <View style={styles.selectedRb} />}
                                </View>
                                <Text style={styles.paymentText}>{method}</Text>
                                {isDisabled && <Text style={{ fontSize: 10, color: '#e65100', marginLeft: 'auto' }}>Locked until verified</Text>}
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* Free Delivery Banner */}
                {isFreeDelivery && itemTotal > 0 && (
                    <View style={{ backgroundColor: '#e6f4ea', padding: 10, marginHorizontal: 15, borderRadius: 8, alignItems: 'center', marginBottom: -5, marginTop: 15 }}>
                        <Text style={{ color: '#137333', fontWeight: 'bold' }}>Yay! Free Delivery Unlocked! 🎉</Text>
                    </View>
                )}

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
                        <Text style={styles.billValue}>
                            {isFreeDelivery ? (
                                <Text style={{ color: '#28a745', fontWeight: 'bold' }}>FREE</Text>
                            ) : (
                                `₹${DELIVERY_FEE.toFixed(2)}`
                            )}
                        </Text>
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
                    <View style={{ flex: 1 }}>
                        <Text style={styles.totalLabel}>Grand Total</Text>
                        <Text style={styles.totalAmount}>₹{grandTotal.toFixed(2)}</Text>
                        {isBelowMinOrder && (
                            <Text style={{ color: '#dc3545', fontSize: 11, marginTop: 2 }}>
                                Add ₹{(minOrderAmount - itemTotal).toFixed(2)} more in items to order
                            </Text>
                        )}
                    </View>
                    <TouchableOpacity 
                        style={[styles.payButton, isBelowMinOrder && { backgroundColor: '#ccc' }]} 
                        onPress={isBelowMinOrder ? undefined : handlePay}
                        activeOpacity={isBelowMinOrder ? 1 : 0.7}
                    >
                        <Text style={styles.payButtonText}>Pay Now</Text>
                    </TouchableOpacity>
                </View>

            {/* Confetti Celebration Overlay */}
            {isFreeDelivery && itemTotal > 0 && (
                <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
                    <ConfettiCannon
                        count={150}
                        origin={{x: -10, y: 0}}
                        fadeOut={true}
                        fallSpeed={3000}
                        explosionSpeed={350}
                    />
                </View>
            )}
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
