import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator, Platform } from 'react-native';
import React, { useState, useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRouter } from 'expo-router';
import { collection, getDocs, doc, getDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { db } from '../../config/FirebaseConfig';
import ProductBlockCart from '@/components/ProductBlockCart';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import BackButton from '@/components/BackButton';

const Cart = () => {
    const navigation = useNavigation();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [itemList, setitemList] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const { currentUser } = useAuth();
    const [productPrices, setProductPrices] = useState<Record<string, number>>({}); // Store prices by product ID

    useEffect(() => {
        navigation.setOptions({
            headerTitle: 'Cart',
            headerTitleAlign: 'center',
            headerShown: true,
            headerTransparent: false,
            headerBlurEffect: 'none',
            headerStyle: {
                backgroundColor: '#ffffff',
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
            headerLeft: () => <BackButton customStyle={styles.headerBackButton} />,
            headerLeftContainerStyle: {
                paddingLeft: 15,
            },
        });
        getItems();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentUser]); // Re-fetch when user changes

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

    const getItems = async () => {
        try {
            setitemList([]);
            // If not logged in, show empty cart
            if (!currentUser) {
                setLoading(false);
                setRefreshing(false);
                return;
            }

            const cartSnapshot = await getDocs(collection(db, 'Users', currentUser.uid, 'Cart'));

            const productPromises = cartSnapshot.docs.map(async (cartDoc) => {
                const cartData = cartDoc.data();
                const productRef = doc(db, 'products', 'categories', cartData.category, cartData.id);
                const productSnap = await getDoc(productRef);

                if (productSnap.exists()) {
                    return {
                        ...productSnap.data(),
                        CardId: cartDoc.id,
                        ...cartData,
                    };
                }
                return null;
            });

            const products = (await Promise.all(productPromises)).filter((product) => product !== null);
            setitemList(products as any[]);
            setLoading(false);
        } catch (error) {
            console.error('Error fetching cart items:', error);
            setLoading(false);
        }
        setRefreshing(false);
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
            <View style={styles.emptymsg_container}>
                <Text style={styles.emptymsg}>Cart is Empty</Text>
            </View>
        );
    }

    // Calculate total price
    const total = Object.values(productPrices).reduce((sum, price) => sum + (typeof price === 'number' ? price : 0), 0);

    // Move to orders when ordered
    const moveCartToOrders = async () => {
        try {
            setLoading(true);

            const cartCollectionRef = collection(db, 'Users', currentUser.uid, 'Cart');
            const ordersCollectionRef = collection(db, 'Users', currentUser.uid, 'Orders');
            const cartSnapshot = await getDocs(cartCollectionRef);

            if (cartSnapshot.empty) {
                setTimeout(() => Alert.alert('Error', 'Your cart is empty'), 0);
                setLoading(false);
                return;
            }

            const batch: Promise<any>[] = [];
            const orderPromises: Promise<any>[] = [];
            for (const cartDoc of cartSnapshot.docs) {
                const cartData = cartDoc.data();

                // Validate that the required fields exist
                const { id: productId, category, sellerid: sellerId, quantity } = cartData;
                if (!productId || !category || !sellerId || !quantity) {
                    console.error(`Missing data in cart item ${cartDoc.id}:`, cartData);
                    continue; // Skip this item if data is missing
                }
                try {
                    // Fetch product details
                    const productRef = doc(db, 'products', 'categories', category, productId);
                    const productSnap = await getDoc(productRef);
                    const productData = productSnap.exists() ? productSnap.data() : null;
                    const productName = productData?.name || `Product ${productId}`;
                    const mrp = productData?.mrp || 0;

                    // Fetch price from the seller's products subcollection
                    const sellerProductRef = collection(db, 'sellers', sellerId, 'products');
                    const sellerProductSnapshot = await getDocs(sellerProductRef);

                    let price = 0;
                    let sellerFound = false;
                    sellerProductSnapshot.forEach((doc) => {
                        if (doc.data().productid === productId) {
                            price = doc.data().price;
                            sellerFound = true;
                        }
                    });

                    if (!sellerFound) {
                        console.error(`Seller ${sellerId} does not have product ${productId}`);
                        price = mrp; // Use MRP as fallback
                    }
                    // Multiply MRP and price by quantity
                    const totalMrp = mrp * quantity;
                    const totalPrice = price * quantity;

                    // Prepare additional fields for order
                    const orderData = {
                        ...cartData,
                        name: productName, // Include product name for better data availability
                        mrp: totalMrp,
                        price: totalPrice,
                        date: new Date().toISOString(),
                        status: 'Yet to be Shipped',
                        orderCreatedAt: new Date(), // Add timestamp for reliable sorting
                    };

                    // Write to orders collection
                    const orderDocRef = doc(ordersCollectionRef, cartDoc.id);
                    orderPromises.push(setDoc(orderDocRef, orderData));

                    // Prepare deletion from cart collection
                    const cartDocRef = doc(cartCollectionRef, cartDoc.id);
                    batch.push(deleteDoc(cartDocRef));
                } catch (error) {
                    console.error(`Error processing cart item ${cartDoc.id}:`, error);
                }
            }

            // Wait for all order documents to be written
            await Promise.all(orderPromises);

            // Execute all cart item deletions in batch
            await Promise.all(batch);

            // Show success message and navigate to orders
            // Show success message and navigate to orders
            setTimeout(() => {
                Alert.alert(
                    'Order Confirmed',
                    'Your order has been successfully placed!',
                    [
                        {
                            text: 'View Orders',
                            onPress: () => {
                                setTimeout(() => {
                                    router.push('/profile_screens/Orders');
                                }, 500);
                            },
                        },
                        {
                            text: 'Continue Shopping',
                            onPress: () => router.push('/(tabs)/home'),
                            style: 'cancel',
                        },
                    ]
                );
            }, 0);

            // Clear the cart items from state
            setitemList([]);
            setProductPrices({});
        } catch (error) {
            console.error('Error moving cart to orders:', error);
            setTimeout(() => Alert.alert('Error', 'Failed to place order. Please try again.'), 0);
        } finally {
            setLoading(false);
            refresh(); // Refresh cart data in case something wasn't properly deleted
        }
    };

    return (
        <View style={styles.container}>
            <FlatList
                data={itemList}
                renderItem={({ item }) => (
                    <ProductBlockCart product={item} onDelete={refresh} sendPrice={addprice} />
                )}
                keyExtractor={(item, index) => (item?.CardId ? item.CardId : index.toString())}
                refreshing={refreshing}
                onRefresh={refresh}
                contentContainerStyle={{ paddingBottom: 150 }}
            />
            <View style={[styles.bottomContainer, { paddingBottom: insets.bottom + 15 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 20 }}>
                    <Text style={styles.totalText}>Total: ₹{total.toFixed(2)}</Text>
                </View>
                <TouchableOpacity
                    style={[styles.orderButton, loading && styles.orderButtonDisabled]}
                    onPress={() => router.push('/cart/checkout')}
                    disabled={loading}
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