import { View, Text, StyleSheet, FlatList, Platform, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import React, { useEffect, useState, useCallback } from 'react';
import { collection, getDocs, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../services/firebase';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter, useNavigation, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import BackButton from '@/components/BackButton';
import { Ionicons } from '@expo/vector-icons';
import { formatTime } from '../../utils/delivery';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const getStatusForTime = (createdAtMs: number, estimatedDeliveryMs?: number, orderId?: string) => {
    const now = Date.now();
    const elapsed = now - createdAtMs;

    // If we have an estimated delivery time, use it for proportions
    if (estimatedDeliveryMs) {
        let earlyOffset = 0;
        if (orderId) {
            const magicNumber = orderId.charCodeAt(0) % 3;
            if (magicNumber === 1) earlyOffset = 2 * 60 * 1000; // 2 mins early
            if (magicNumber === 2) earlyOffset = 5 * 60 * 1000; // 5 mins early
        }
        const totalDuration = Math.max(60000, estimatedDeliveryMs - createdAtMs - earlyOffset);
        // Adjusted timing for more realistic progression:
        // Order Placed -> Confirmed by Store: 5% (quick)
        // Confirmed by Store -> Packed: 20% (medium)
        // Packed -> Dispatched: 35% (a little less than medium)
        // Dispatched -> Out for Delivery: 60% (a little less than medium)
        // Out for Delivery -> Delivered: 100% (more time for actual delivery)
        if (elapsed >= totalDuration) return 'Delivered';
        if (elapsed >= totalDuration * 0.60) return 'Out for Delivery';
        if (elapsed >= totalDuration * 0.35) return 'Dispatched';
        if (elapsed >= totalDuration * 0.20) return 'Packed';
        if (elapsed >= totalDuration * 0.05) return 'Confirmed by Store';
        return 'Order Placed';
    }

    // Fallback to static times if no estimate
    const flow = [
        { status: 'Order Placed', time: 0 },
        { status: 'Confirmed by Store', time: 10000 },
        { status: 'Packed', time: 30000 },
        { status: 'Dispatched', time: 60000 },
        { status: 'Out for Delivery', time: 120000 },
        { status: 'Delivered', time: 240000 }
    ];

    for (let i = flow.length - 1; i >= 0; i--) {
        if (elapsed >= flow[i].time) {
            return flow[i].status;
        }
    }
    return 'Order Placed';
};

export default function Orders() {
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const router = useRouter();
    const navigation = useNavigation();
    const { currentUser } = useAuth();

    useEffect(() => {
        navigation.setOptions({
            headerTitle: 'My Orders',
            headerTitleAlign: 'center',
            headerShown: true,
            headerStyle: { backgroundColor: '#fff' },
            headerTitleStyle: { color: Colors.light.primary, fontWeight: '600', fontSize: 18 },
            headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
        });
    }, []);



    const fetchOrders = () => {
        if (!currentUser) return;
        setLoading(true);

        const ordersRef = query(collection(db, 'orders'), where('userId', '==', currentUser.uid));

        // Real-time listener
        const unsubscribe = onSnapshot(ordersRef, (snapshot) => {
            const fetchedOrders = snapshot.docs.map((d) => {
                const data = d.data();
                const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().getTime() :
                    (data.createdAt instanceof Date ? data.createdAt.getTime() : new Date(data.createdAt).getTime());

                const estimatedDelivery = data.estimatedDelivery?.toDate ? data.estimatedDelivery.toDate().getTime() :
                    (data.estimatedDelivery ? new Date(data.estimatedDelivery).getTime() : null);

                // Calculate status for display
                const computedStatus = getStatusForTime(createdAt, estimatedDelivery, d.id);
                const displayStatus = (data.status === 'Delivered' || data.status === 'Cancelled') ? data.status : computedStatus;

                // Fetch dynamic pharmacy name for legacy orders
                if (data.pharmacyId && (!data.pharmacyName || data.pharmacyName.includes('QuickMeds'))) {
                    import('firebase/firestore').then(({ getDoc, doc }) => {
                        getDoc(doc(db, 'pharmacies', data.pharmacyId)).then(sellerDoc => {
                            if (sellerDoc.exists()) {
                                const realName = sellerDoc.data().name;
                                if (realName) {
                                    setOrders(currentOrders => 
                                        currentOrders.map(o => o.id === d.id ? { ...o, pharmacyName: realName } : o)
                                    );
                                }
                            }
                        });
                    });
                }

                return {
                    id: d.id,
                    ...data,
                    status: displayStatus,
                    createdAt: createdAt,
                    estimatedDelivery: estimatedDelivery
                };
            });

            // Sort by date desc
            fetchedOrders.sort((a, b) => b.createdAt - a.createdAt);

            // Deduplicate just in case (though snapshot shouldn't have dupes)
            const uniqueOrders = fetchedOrders.filter((item, index, self) =>
                index === self.findIndex((t) => (
                    t.id === item.id
                ))
            );

            setOrders(uniqueOrders);
            setLoading(false);
            setRefreshing(false);
        }, (error) => {
            console.error("Error fetching orders:", error);
            setLoading(false);
            setRefreshing(false);
        });

        return unsubscribe;
    };

    useFocusEffect(
        useCallback(() => {
            let unsub: () => void;
            if (currentUser) {
                unsub = fetchOrders() as any;
            }
            return () => {
                if (unsub) unsub();
            };
        }, [currentUser])
    );

    const handleRefresh = () => {
        setRefreshing(true);
        // Re-trigger listener (though onSnapshot handles it, this might be redundant but gives user feedback)
        // In onSnapshot pattern, refresh isn't strictly needed, but we can just let it be.
        setTimeout(() => setRefreshing(false), 1000);
    };

    const renderOrderItem = ({ item }: { item: any }) => {
        // Calculate progress for stepper
        const orderStatuses = ['Order Placed', 'Confirmed by Store', 'Packed', 'Dispatched', 'Out for Delivery', 'Delivered'];
        const currentStatusIndex = orderStatuses.indexOf(item.status);
        const progress = Math.max(0, currentStatusIndex / (orderStatuses.length - 1));

        return (
            <TouchableOpacity
                style={styles.card}
                onPress={() => router.push({
                    pathname: '/profile/OrderDetails',
                    params: { orderId: item.id, orderData: JSON.stringify(item) }
                })}
            >
                {/* Header */}
                <View style={styles.cardHeader}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.sellerName} numberOfLines={1} ellipsizeMode="tail">Seller: {item.pharmacyName || item.sellerId}</Text>
                        <Text style={styles.orderId}>Order #{item.orderId || item.id.slice(0, 6)}</Text>
                    </View>
                    <View style={styles.statusBadge}>
                        <Text style={[styles.statusText, {
                            color: item.status === 'Delivered' ? '#28a745' : item.status === 'Cancelled' ? '#ef4444' : Colors.light.primary
                        }]}>
                            {item.status}
                        </Text>
                    </View>
                </View>

                {/* Items Preview */}
                <View style={styles.itemsContainer}>
                    {item.items && item.items.slice(0, 2).map((prod: any, idx: number) => (
                        <Text key={idx} style={styles.itemText} numberOfLines={1}>
                            {prod.quantity}x {prod.name}
                        </Text>
                    ))}
                    {item.items && item.items.length > 2 && (
                        <Text style={styles.moreText}>+ {item.items.length - 2} more items</Text>
                    )}
                </View>

                {/* Footer */}
                <View style={styles.cardFooter}>
                    <View>
                        <Text style={styles.dateText}>
                            {new Date(item.createdAt).toLocaleDateString()} at {formatTime(new Date(item.createdAt))}
                        </Text>
                        {item.estimatedDelivery && (
                            <Text style={[styles.etaText, item.status === 'Delivered' && { color: '#059669', fontWeight: 'bold' }]}>
                                {item.status === 'Delivered' ? (
                                    (() => {
                                        let earlyOffset = 0;
                                        if (item.id) {
                                            const magicNumber = item.id.charCodeAt(0) % 3;
                                            if (magicNumber === 1) earlyOffset = 2; // 2 mins early
                                            if (magicNumber === 2) earlyOffset = 5; // 5 mins early
                                        }
                                        return earlyOffset > 0 ? `Reached ${earlyOffset} Mins Early! 🎉` : 'Reached On Time! 🎉';
                                    })()
                                ) : (
                                    `ETA: ${formatTime(new Date(item.estimatedDelivery))}`
                                )}
                            </Text>
                        )}
                    </View>
                    <Text style={styles.amountText}>₹{item.totalAmount?.toFixed(2)}</Text>
                </View>

                {/* Progress Bar (Visual Only) */}
                <View style={styles.progressBarBg}>
                    <View style={[styles.progressBarFill, { flex: progress }]} />
                </View>
            </TouchableOpacity>
        );
    };

    if (loading && !refreshing) {
        return <View style={styles.center}><ActivityIndicator size="large" color={Colors.light.primary} /></View>;
    }

    return (
        <View style={styles.container}>
            <FlatList
                data={orders}
                renderItem={renderOrderItem}
                keyExtractor={item => item.id}
                contentContainerStyle={[styles.listContent, orders.length === 0 && { flex: 1, justifyContent: 'center' }]}
                refreshing={refreshing}
                onRefresh={handleRefresh}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Ionicons name="cart-outline" size={60} color="#ccc" />
                        <Text style={styles.emptyText}>No orders yet</Text>
                        <TouchableOpacity style={styles.shopBtn} onPress={() => router.replace('/(tabs)/home')}>
                            <Text style={styles.shopBtnText}>Start Shopping</Text>
                        </TouchableOpacity>
                    </View>
                }
            />
        </View>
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
    listContent: {
        padding: 15,
        paddingBottom: 50
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 12,
        marginBottom: 15,
        padding: 15,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 10
    },
    sellerName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333'
    },
    orderId: {
        fontSize: 12,
        color: '#888',
        marginTop: 2
    },
    statusBadge: {
        backgroundColor: '#f0fdf4',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6
    },
    statusText: {
        fontSize: 12,
        fontWeight: '600'
    },
    itemsContainer: {
        marginBottom: 12
    },
    itemText: {
        fontSize: 14,
        color: '#555',
        marginBottom: 2
    },
    moreText: {
        fontSize: 12,
        color: '#888',
        marginTop: 2
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0'
    },
    dateText: {
        fontSize: 12,
        color: '#999',
        marginBottom: 2
    },
    etaText: {
        fontSize: 12,
        color: '#28a745',
        fontWeight: '600'
    },
    amountText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333'
    },
    progressBarBg: {
        height: 4,
        backgroundColor: '#eee',
        borderRadius: 2,
        marginTop: 12,
        flexDirection: 'row',
        overflow: 'hidden'
    },
    progressBarFill: {
        backgroundColor: Colors.light.primary,
        borderRadius: 2
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 0 // Remove top margin as we center vertically
    },
    emptyText: {
        marginTop: 10,
        fontSize: 16,
        color: '#888'
    },
    shopBtn: {
        marginTop: 15,
        backgroundColor: Colors.light.primary,
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: 8
    },
    shopBtnText: {
        color: '#fff',
        fontWeight: '600'
    }
});