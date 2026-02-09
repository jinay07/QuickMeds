import { View, Text, StyleSheet, FlatList, Platform, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import React, { useEffect, useState, useCallback } from 'react';
import { collection, getDocs, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../config/FirebaseConfig';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter, useNavigation, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import BackButton from '@/components/BackButton';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const STATUS_FLOW = [
    { status: 'Order Placed', time: 0 },
    { status: 'Confirmed by Store', time: 10000 }, // 10s
    { status: 'Packed', time: 30000 },            // 30s
    { status: 'Dispatched', time: 60000 },        // 1m
    { status: 'Out for Delivery', time: 120000 }, // 2m
    { status: 'Delivered', time: 240000 }         // 4m
];

const getStatusForTime = (createdAtMs: number) => {
    const elapsed = Date.now() - createdAtMs;
    // Find the last status that matches the elapsed time
    for (let i = STATUS_FLOW.length - 1; i >= 0; i--) {
        if (elapsed >= STATUS_FLOW[i].time) {
            return STATUS_FLOW[i].status;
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

    useFocusEffect(
        useCallback(() => {
            if (currentUser) fetchOrders();
        }, [currentUser])
    );

    const fetchOrders = () => {
        if (!currentUser) return;
        setLoading(true);

        const ordersRef = collection(db, 'Users', currentUser.uid, 'Orders');

        // Real-time listener
        const unsubscribe = onSnapshot(ordersRef, (snapshot) => {
            const fetchedOrders = snapshot.docs.map((d) => {
                const data = d.data();
                const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().getTime() :
                    (data.createdAt instanceof Date ? data.createdAt.getTime() : new Date(data.createdAt).getTime());

                // Calculate status for display ONLY (don't write to DB here to avoid conflicts)
                const computedStatus = getStatusForTime(createdAt);
                // Use computed status if it's "ahead" of stored status, otherwise use stored (e.g. if we delivered manually)
                // Actually, just showing computed status logic based on time is cleaner for this simulation.
                // We'll prioritize the computed status if stored status is not 'Delivered'.
                const displayStatus = (data.status === 'Delivered') ? 'Delivered' : computedStatus;

                return {
                    id: d.id,
                    ...data,
                    status: displayStatus,
                    createdAt: createdAt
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
        const currentStatusIndex = STATUS_FLOW.findIndex(s => s.status === item.status);
        const progress = (currentStatusIndex / (STATUS_FLOW.length - 1));

        return (
            <TouchableOpacity
                style={styles.card}
                onPress={() => router.push({
                    pathname: '/profile_screens/OrderDetails',
                    params: { orderId: item.id, orderData: JSON.stringify(item) }
                })}
            >
                {/* Header */}
                <View style={styles.cardHeader}>
                    <View>
                        <Text style={styles.sellerName}>Seller: {item.sellerId}</Text>
                        <Text style={styles.orderId}>Order #{item.orderId || item.id.slice(0, 6)}</Text>
                    </View>
                    <View style={styles.statusBadge}>
                        <Text style={[styles.statusText, {
                            color: item.status === 'Delivered' ? '#28a745' : Colors.light.primary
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
                            {new Date(item.createdAt).toLocaleDateString()} at {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                        {item.estimatedDelivery && item.status !== 'Delivered' && (
                            <Text style={styles.etaText}>
                                ETA: {new Date(item.estimatedDelivery).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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
                contentContainerStyle={styles.listContent}
                refreshing={refreshing}
                onRefresh={handleRefresh}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Ionicons name="cart-outline" size={60} color="#ccc" />
                        <Text style={styles.emptyText}>No orders yet</Text>
                        <TouchableOpacity style={styles.shopBtn} onPress={() => router.push('/(tabs)/home')}>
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
        alignItems: 'center',
        marginTop: 50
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