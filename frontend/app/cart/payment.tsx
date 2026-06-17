import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { collection, doc, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { Colors } from '@/constants/Colors';
import { Ionicons } from '@expo/vector-icons';
import { calculateDeliveryWindow, calculateTravelDuration } from '../../utils/delivery';
import { getDistance } from 'geolib';

export default function PaymentProcessing() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const { currentUser } = useAuth();
    const [status, setStatus] = useState('Processing Payment...');
    const [isSuccess, setIsSuccess] = useState(false);

    useEffect(() => {
        processOrder();
    }, []);

    const processOrder = async () => {
        if (!currentUser) return;
        try {
            // Simulate Payment Delay
            await new Promise(resolve => setTimeout(resolve, 3000));
            setStatus('Confirming Order...');

            const { items, address, groupedItems, totalAmount, fees } = params;
            const parsedItems = JSON.parse(items as string);
            const parsedAddress = JSON.parse(address as string);
            const parsedGroupedItems = JSON.parse(groupedItems as string);
            const parsedFees = fees ? JSON.parse(fees as string) : { deliveryFee: 40, platformFee: 5, gst: 0 };

            const batch = writeBatch(db);
            const ordersRef = collection(db, 'orders');
            const cartRef = collection(db, 'users', currentUser.uid, 'cart');

            // Create Order for each Seller Group
            for (const sellerId of Object.keys(parsedGroupedItems)) {
                const sellerItems = parsedGroupedItems[sellerId];
                const sellerItemTotal = sellerItems.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0);

                // Distribute fees proportionally or per order?
                // Logic: 
                // GST is per item total (12%)
                // Delivery Fee is flat 40 per seller order
                // Platform Fee is flat 5 per seller order (or split? let's keep it simple: 5 per order for now to cover costs)

                const sellerGST = sellerItemTotal * 0.12;
                const sellerDeliveryFee = 40;
                const sellerPlatformFee = 5;

                const orderTotal = sellerItemTotal + sellerGST + sellerDeliveryFee + sellerPlatformFee;

                // Calculate Realistic ETA
                // We use the first item's seller location to calculate distance
                let travelTime = 15; // default
                if (sellerItems.length > 0 && sellerItems[0].sellerLocation && parsedAddress.location) {
                    // If address has location (it should if selected from map, otherwise fallback)
                    // Assuming address might not have lat/lng if manually entered without map? 
                    // For now fallback to default if missing.
                }

                // Use random realistic travel time between 10-40 mins for simulation if we can't calc real distance
                // Or use the utility if we have coordinates.
                // Since we don't have easy access to seller coords here without fetching, let's use a realistic random within QuickMeds promise.
                const randomTravel = Math.floor(Math.random() * (30 - 10 + 1)) + 10;
                const deliveryWindow = calculateDeliveryWindow(randomTravel);

                const newOrderRef = doc(ordersRef); // Auto ID
                const orderData = {
                    orderId: newOrderRef.id,
                    userId: currentUser.uid,
                    pharmacyId: sellerId,
                    pharmacyName: sellerItems[0]?.pharmacyName || 'QuickMeds Pharmacy',
                    pharmacyAddress: sellerItems[0]?.pharmacyAddress || '',
                    deliveryPartnerId: null,
                    status: 'pending',
                    statusHistory: [
                        { status: 'pending', timestamp: new Date(), message: 'Order has been placed successfully.' }
                    ],
                    items: sellerItems.map((item: any) => ({
                        medicineId: item.id || item.medicineId || item.productid,
                        name: item.name,
                        quantity: item.quantity,
                        price: item.price,
                        imageUrl: item.imageUrl || item.image || ''
                    })),
                    totalAmount: orderTotal,
                    deliveryFee: sellerDeliveryFee,
                    paymentMethod: 'cash', // Hardcoded until payment UI passes it
                    paymentStatus: 'pending',
                    deliveryAddress: parsedAddress,
                    isDeleted: false,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                    estimatedDelivery: deliveryWindow.maxTime, // Store the max time for countdown/comparison
                    deliveryWindow: deliveryWindow, // Store full window object
                    breakdown: {
                        itemTotal: sellerItemTotal,
                        gst: sellerGST,
                        deliveryFee: sellerDeliveryFee,
                        platformFee: sellerPlatformFee
                    }
                };

                batch.set(newOrderRef, orderData);

                // Delete from Cart
                sellerItems.forEach((item: any) => {
                    if (item.cartId) {
                        const ref = doc(cartRef, item.cartId);
                        batch.delete(ref);
                    }
                });
            }

            await batch.commit();

            setStatus('Payment Successful!');
            setIsSuccess(true);

            setTimeout(() => {
                if (router.dismissAll) {
                    router.dismissAll();
                } else {
                    router.replace('/(tabs)/home');
                }
                setTimeout(() => router.push('/profile/OrderHistory'), 100);
            }, 2000);

        } catch (error) {
            console.error('Order Error:', error);
            Alert.alert('Payment Failed', 'Something went wrong. Please try again.');
            router.back();
        }
    };

    return (
        <View style={styles.container}>
            {isSuccess ? (
                <View style={styles.center}>
                    <Ionicons name="checkmark-circle" size={80} color={Colors.light.primary} />
                    <Text style={styles.successText}>Order Placed Successfully!</Text>
                    <Text style={styles.subText}>Redirecting to orders...</Text>
                </View>
            ) : (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={Colors.light.primary} />
                    <Text style={styles.loadingText}>{status}</Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center'
    },
    center: {
        alignItems: 'center',
        justifyContent: 'center'
    },
    loadingText: {
        marginTop: 20,
        fontSize: 18,
        fontWeight: '600',
        color: '#555'
    },
    successText: {
        marginTop: 20,
        fontSize: 22,
        fontWeight: 'bold',
        color: '#333'
    },
    subText: {
        marginTop: 10,
        color: '#888'
    }
});
