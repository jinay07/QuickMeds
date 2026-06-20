import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator, Platform } from 'react-native';
import React, { useState, useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRouter, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { collection, getDocs, doc, getDoc, deleteDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../../services/firebase';
import CartProductRow from '@/components/CartProductRow';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import EmptyState from '@/components/EmptyState';

const Cart = () => {
    const navigation = useNavigation();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [itemList, setitemList] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const { currentUser } = useAuth();
    const [productPrices, setProductPrices] = useState<Record<string, number>>({}); // Store prices by product ID
    const [minOrderAmount, setMinOrderAmount] = useState(99);

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const settingsDoc = await getDoc(doc(db, 'settings', 'global'));
                if (settingsDoc.exists()) {
                    const sData = settingsDoc.data();
                    if (sData.minimumOrderAmount !== undefined) {
                        setMinOrderAmount(Number(sData.minimumOrderAmount));
                    }
                }
            } catch (e) {
                console.error("Error fetching global settings in cart:", e);
            }
        };
        fetchSettings();
    }, []);

    useEffect(() => {
        navigation.setOptions({
            headerTitle: 'Cart',
            headerTitleAlign: 'center',
            headerShown: true,
            headerTransparent: false,
            headerBlurEffect: 'none',
            headerStyle: {
                backgroundColor: '#ffffff',
                borderBottomWidth: 1,
                borderBottomColor: '#eee',
                ...(Platform.OS === 'ios' && {
                    shadowColor: 'transparent',
                    shadowOpacity: 0,
                    elevation: 0,
                }),
            },
            headerTitleStyle: {
                color: '#1D9C93',
                fontWeight: '600',
                fontSize: 18,
            },
            headerLeft: () => <View style={{ width: 28, height: 28, margin: 4 }} />,
            headerLeftContainerStyle: {
                paddingLeft: 15,
            },
            headerRight: () => <View style={{ width: 28, height: 28, margin: 4 }} />,
            headerRightContainerStyle: {
                paddingRight: 15,
            },
        });
    }, [navigation]);

    // useFocusEffect is no longer strictly needed for fetching because onSnapshot 
    // stays alive as long as the component is mounted, but it's safe to keep if other things need it.
    useFocusEffect(
        useCallback(() => {
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [currentUser])
    );

    const refresh = () => {
        setRefreshing(true);
        getItems();
    };

    const addprice = (productId: string, price: number) => {
        setProductPrices((prevPrices) => ({
            ...prevPrices,
            [productId]: price,
        }));
    };

    useEffect(() => {
        if (!currentUser) {
            setitemList([]);
            setLoading(false);
            setRefreshing(false);
            return;
        }

        setLoading(true);
        const unsubscribe = onSnapshot(collection(db, 'customers', currentUser.uid, 'cart'), async (cartSnapshot) => {
            try {
                const productPromises = cartSnapshot.docs.map(async (cartDoc) => {
                    const cartData = cartDoc.data();
                    const medicineId = cartData.medicineId || cartData.id;
                    
                    const rootSnap = await getDoc(doc(db, 'medicines', medicineId));
                    if (rootSnap.exists()) {
                        return { ...rootSnap.data(), CardId: cartDoc.id, ...cartData };
                    }
                    
                    return null;
                });

                const products = (await Promise.all(productPromises)).filter((product) => product !== null);
                setitemList(products as any[]);
                setLoading(false);
                setRefreshing(false);
            } catch (error) {
                console.error('Error fetching cart items:', error);
                setLoading(false);
                setRefreshing(false);
            }
        }, (error) => {
            console.error('Snapshot error:', error);
            setLoading(false);
            setRefreshing(false);
        });

        return () => unsubscribe();
    }, [currentUser]);

    const getItems = async () => {
        // onSnapshot handles real-time updates now.
        // We keep this function for the manual pull-to-refresh if user really wants to pull
        setRefreshing(true);
        setTimeout(() => setRefreshing(false), 500);
    };

    if (loading) {
        return <ActivityIndicator size="large" color={Colors.light.primary} style={styles.loading} />;
    }

    // If not logged in, prompt to login
    if (!currentUser) {
        return (
            <View style={styles.emptymsg_container}>
                <Text style={styles.emptymsg}>Please log in to view your cart</Text>
                <TouchableOpacity
                    style={styles.loginButton}
                    onPress={() => router.push('/auth/login')}
                >
                    <Text style={styles.loginButtonText}>Log In</Text>
                </TouchableOpacity>
            </View>
        );
    }

    if (itemList.length === 0 && !refreshing) {
        return (
            <View style={{ flex: 1, backgroundColor: 'white' }}>
                <EmptyState
                    icon="cart"
                    title="Your Cart is Empty"
                    subtitle="Looks like you haven't added any medicines to your cart yet."
                    iconColor={Colors.light.primary}
                />
                <View style={{ padding: 20, paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 20) : 30, alignItems: 'center' }}>
                    <TouchableOpacity
                        style={[styles.orderButton, { width: '60%' }]}
                        onPress={() => router.navigate('/(tabs)/home')}
                    >
                        <Text style={styles.orderButtonText}>Browse Medicines</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // Calculate total price
    const total = Object.values(productPrices).reduce((sum, price) => sum + (typeof price === 'number' ? price : 0), 0);
    const isBelowMinOrder = total > 0 && total < minOrderAmount;

    // Removed legacy moveCartToOrders function that was dead code

    return (
        <View style={styles.container}>
            <FlatList
                data={itemList}
                renderItem={({ item }) => (
                    <CartProductRow product={item} onDelete={refresh} sendPrice={addprice} />
                )}
                keyExtractor={(item, index) => (item?.CardId ? item.CardId : index.toString())}
                refreshing={refreshing}
                onRefresh={refresh}
                contentContainerStyle={{ paddingBottom: 150 }}
            />
            <View style={[styles.bottomContainer, { paddingBottom: 15 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 20 }}>
                    <Text style={styles.totalText}>Total: ₹{total.toFixed(2)}</Text>
                </View>
                {isBelowMinOrder && (
                    <Text style={{ color: '#dc3545', fontSize: 13, marginBottom: 10, textAlign: 'center', marginHorizontal: 20, fontWeight: '500' }}>
                        Add ₹{(minOrderAmount - total).toFixed(2)} more to proceed to checkout
                    </Text>
                )}
                <TouchableOpacity
                    style={[styles.orderButton, (loading || isBelowMinOrder) && styles.orderButtonDisabled]}
                    onPress={() => {
                        if (isBelowMinOrder) return;
                        router.push('/cart/checkout');
                    }}
                    disabled={loading || isBelowMinOrder}
                >
                    {loading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                        <Text style={styles.orderButtonText}>Proceed to Checkout</Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};

export default Cart;

const styles = StyleSheet.create({
    loading: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptymsg_container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptymsg: {
        color: 'black',
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center',
        fontSize: 14,
        fontFamily: 'sora',
    },
    container: {
        flex: 1,
        justifyContent: 'space-between',
        backgroundColor: 'white',
    },
    bottomContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: 'white',
        borderTopWidth: 1,
        borderTopColor: '#eee',
        paddingTop: 15,
        elevation: 10,
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: -3,
        },
        shadowOpacity: 0.1,
        shadowRadius: 3,
    },
    totalText: {
        fontSize: 18,
        fontFamily: 'sora_sbold',
        color: '#333'
    },
    orderButton: {
        backgroundColor: Colors.light.primary,
        paddingVertical: 12, // matched with payButton
        marginHorizontal: 20,
        borderRadius: 8, // matched with payButton
        alignItems: 'center',
        justifyContent: 'center',
    },
    orderButtonDisabled: {
        backgroundColor: '#aaaaaa', // Light gray color when disabled
        opacity: 0.7,
    },
    orderButtonText: {
        color: 'white',
        fontSize: 16,
        fontFamily: 'sora',
    },
    loginButton: {
        backgroundColor: Colors.light.primary,
        padding: 10,
        margin: 20,
        borderRadius: 10,
        alignItems: 'center',
    },
    loginButtonText: {
        color: 'white',
        fontSize: 16,
        fontFamily: 'sora',
    },
    headerBackButton: {
        marginLeft: 0,
        paddingHorizontal: 0,
    },
});