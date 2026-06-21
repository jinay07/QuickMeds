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
import { sendAdminNotification } from '../../utils/notifications';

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

            const { items, address, groupedItems, totalAmount, fees, prescriptionUrl, requiresPrescription, ocrStatus, ocrConfidence, ocrText, paymentMethod, travelTime } = params;
            const parsedItems = JSON.parse(items as string);
            const parsedAddress = JSON.parse(address as string);
            const parsedGroupedItems = JSON.parse(groupedItems as string);
            const parsedFees = fees ? JSON.parse(fees as string) : { deliveryFee: 40, platformFee: 5, gst: 0 };
            const parsedTravelTime = travelTime ? parseInt(travelTime as string, 10) : 15;

            const isPrescriptionRequired = requiresPrescription === 'true';
            let initialStatus = 'pending';
            if (isPrescriptionRequired) {
                if (ocrStatus === 'approved') {
                    initialStatus = 'pending'; // Auto-approved, ready for pharmacy
                } else {
                    initialStatus = 'Pending Verification'; // Admin must review
                }
            }

            const batch = writeBatch(db);
            const ordersRef = collection(db, 'orders');
            const cartRef = collection(db, 'customers', currentUser.uid, 'cart');

            const numSellers = Object.keys(parsedGroupedItems).length;

            // Create Order for each Seller Group
            for (const sellerId of Object.keys(parsedGroupedItems)) {
                const sellerItems = parsedGroupedItems[sellerId];
                const sellerItemTotal = sellerItems.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0);

                const sellerGST = sellerItemTotal * 0.12;
                const sellerDeliveryFee = parsedFees.deliveryFee / numSellers;
                const sellerPlatformFee = parsedFees.platformFee / numSellers;

                const orderTotal = sellerItemTotal + sellerGST + sellerDeliveryFee + sellerPlatformFee;

                // --- Fee Distribution (Swiggy Model) ---
                const COMMISSION_RATE = 0.10; // 10% commission on item total
                const commissionAmount = sellerItemTotal * COMMISSION_RATE;
                
                const pharmacyPayout = (sellerItemTotal + sellerGST) - commissionAmount;
                const deliveryPartnerPayout = sellerDeliveryFee; // 100% of delivery fee to driver
                const quickMedsRevenue = sellerPlatformFee + commissionAmount;
                // ----------------------------------------

                // Use the locked delivery window from checkout to guarantee identical ETA
                // If not provided (old clients), recalculate as fallback
                let deliveryWindow;
                if (params.lockedDeliveryWindowFormatted && params.lockedDeliveryWindowMin && params.lockedDeliveryWindowMax) {
                    deliveryWindow = {
                        minTime: new Date(params.lockedDeliveryWindowMin as string),
                        maxTime: new Date(params.lockedDeliveryWindowMax as string),
                        formatted: params.lockedDeliveryWindowFormatted as string
                    };
                } else {
                    deliveryWindow = calculateDeliveryWindow(parsedTravelTime);
                }

                const newOrderRef = doc(ordersRef); // Auto ID
                const orderData = {
                    orderId: newOrderRef.id,
                    userId: currentUser.uid,
                    pharmacyId: sellerId,
                    pharmacyName: sellerItems[0]?.pharmacyName || 'QuickMeds Pharmacy',
                    pharmacyAddress: sellerItems[0]?.pharmacyAddress || '',
                    deliveryPartnerId: null,
                    status: initialStatus,
                    statusHistory: [
                        { status: initialStatus, timestamp: new Date(), message: isPrescriptionRequired ? 'Order placed. Pending prescription verification by pharmacist.' : 'Order has been placed successfully.' }
                    ],
                    prescriptionUrl: isPrescriptionRequired ? prescriptionUrl : null,
                    requiresPrescription: isPrescriptionRequired,
                    items: sellerItems.map((item: any) => ({
                        medicineId: item.id || item.medicineId || item.productid,
                        name: item.name,
                        quantity: item.quantity,
                        price: item.price,
                        imageUrl: item.imageUrl || '',
                        category: item.category || 'Uncategorized'
                    })),
                    totalAmount: orderTotal,
                    deliveryFee: sellerDeliveryFee,
                    paymentMethod: paymentMethod || 'Cash on Delivery',
                    paymentStatus: paymentMethod === 'Cash on Delivery' ? 'pending' : 'completed',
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
                        platformFee: sellerPlatformFee,
                        commissionAmount: commissionAmount
                    },
                    payouts: {
                        pharmacy: pharmacyPayout,
                        deliveryPartner: deliveryPartnerPayout,
                        platform: quickMedsRevenue
                    }
                };

                batch.set(newOrderRef, orderData);

                // Add to Prescriptions Collection if required
                if (isPrescriptionRequired && prescriptionUrl) {
                    const rxRef = doc(collection(db, 'prescriptions'));
                    batch.set(rxRef, {
                        orderId: newOrderRef.id,
                        userId: currentUser.uid,
                        imageUrl: prescriptionUrl,
                        status: ocrStatus === 'approved' ? 'Approved' : 'Pending Review',
                        ocrConfidence: Number(ocrConfidence || 0),
                        ocrText: ocrText as string || '',
                        ocrMedicinesFound: params.ocrMedicinesFound ? JSON.parse(params.ocrMedicinesFound as string) : [],
                        ocrDoctorName: params.ocrDoctorName as string || '',
                        ocrDate: params.ocrDate as string || '',
                        cartMedicines: params.cartMedicines ? JSON.parse(params.cartMedicines as string) : [],
                        createdAt: new Date(),
                        medicines: sellerItems.map((i: any) => i.name)
                    });
                }

                // Delete from Cart
                sellerItems.forEach((item: any) => {
                    if (item.cartId) {
                        const ref = doc(cartRef, item.cartId);
                        batch.delete(ref);
                    }
                });

                // Send Admin Notifications
                sendAdminNotification(
                    'Order',
                    'New Order Placed',
                    `Order #${newOrderRef.id.slice(0, 8).toUpperCase()} placed by user.`,
                    newOrderRef.id,
                    '/dashboard/orders'
                );

                if (isPrescriptionRequired && ocrStatus === 'needs_review') {
                    sendAdminNotification(
                        'Prescription',
                        'Prescription Manual Review',
                        `Order #${newOrderRef.id.slice(0, 8).toUpperCase()} requires manual prescription verification.`,
                        newOrderRef.id,
                        '/dashboard/prescriptions'
                    );
                }
            }

            await batch.commit();

            setStatus('Payment Successful!');
            setIsSuccess(true);

            setTimeout(() => {
                if (router.dismissAll) {
                    router.dismissAll();
                }
                // Go to Home first so it becomes the bottom of the stack
                router.replace('/(tabs)/home');
                // Then push OrderHistory so the back button goes to Home
                setTimeout(() => {
                    router.push('/profile/OrderHistory');
                }, 100);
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
