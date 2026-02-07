import { View, Text, StyleSheet, StatusBar, FlatList, Platform, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import React, { useEffect, useState, useCallback } from 'react';
import { ActivityIndicator } from 'react-native';
import ProductBlockOrdered from '../../components/ProductBlockOrdered';
import { collection, getDocs, doc, getDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { db } from '../../config/FirebaseConfig';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter, useNavigation, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import BackButton from '@/components/BackButton';
import { OrderCardSkeleton } from '@/components/Skeletons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

// Responsive scaling based on screen size
const widthScale = SCREEN_WIDTH / 375; // Base width for iPhone 8
const heightScale = SCREEN_HEIGHT / 812; // Base height for iPhone 8
const scale = Math.min(widthScale, heightScale);

// Normalize sizes based on device screen dimensions
const normalize = (size: number) => { // Added type annotation for size
    const newSize = size * scale;
    if (Platform.OS === 'ios') {
        return Math.round(newSize);
    }
    return Math.round(newSize * 1.0); // Increased scaling for Android
};

// Responsive padding/margin values
const spacing = {
    xs: normalize(4),
    sm: normalize(8),
    md: normalize(16),
    lg: normalize(24),
    xl: normalize(32)
};

interface OrderItem {
    CardId: string;
    date?: any; // Add date property
    [key: string]: any;  // For other dynamic properties
};
export default function orders() {
    const [itemList, setitemList] = useState<OrderItem[]>([]);
    const [loading, setLoading] = useState(true);

    const [refreshing, setRefreshing] = useState(false);
    const router = useRouter();
    const navigation = useNavigation();
    const { currentUser } = useAuth();

    // When component mounts or user changes
    useEffect(() => {
        console.log("Orders component mounted or user changed:", currentUser?.uid);

        // Reset state when user changes to prevent showing previous user's orders
        setitemList([]);
        setLoading(true);

        // Only fetch orders if a user is logged in
        if (currentUser) {
            refresh();
        } else {
            // No user, so nothing to fetch
            setLoading(false);
        }
    }, [currentUser]);

    const refresh = () => {
        setRefreshing(true);
        // Added slight delay for loading
        setTimeout(() => {
            getItems();
        }, 500);
    }

    useEffect(() => {
        navigation.setOptions({
            headerTitle: 'Orders',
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
            headerRight: () => (
                <TouchableOpacity onPress={refresh} disabled={refreshing || loading} style={styles.headerRightButton}>
                    <MaterialIcons name="refresh" size={24} color="#1D9C93" />
                </TouchableOpacity>
            ),
            headerRightContainerStyle: {
                paddingRight: 15,
            },
        });
    }, [navigation, refresh, refreshing, loading]);

    // Refresh orders whenever this screen comes into focus
    useFocusEffect(
        useCallback(() => {
            console.log("Orders screen focused - refreshing data");
            if (currentUser) {
                refresh();
            }

            // Return cleanup function
            return () => {
                console.log("Orders screen unfocused");
            };
        }, [currentUser])
    );



    const [productPrices, setProductPrices] = useState({}); // Store prices by product ID

    const addprice = (productId: string, price: number) => {
        setProductPrices((prevPrices) => ({
            ...prevPrices,
            [productId]: price
        }));
    }

    const getItems = async () => {
        try {
            console.log("Starting to fetch orders for user:", currentUser?.uid);
            setitemList([]);

            // Check if a user is signed in
            if (!currentUser) {
                console.log('No user is signed in');
                setLoading(false);
                setRefreshing(false);
                return;
            }

            // Use the current user's ID to fetch their orders
            const orderCollectionRef = collection(db, 'Users', currentUser.uid, 'Orders');
            console.log("Fetching orders from:", `Users/${currentUser.uid}/Orders`);

            const orderSnapshot = await getDocs(orderCollectionRef);

            console.log(`Found ${orderSnapshot.docs.length} orders for user ${currentUser.uid}`);

            // If there are no orders, end early
            if (orderSnapshot.empty) {
                console.log('No orders found for this user');
                setLoading(false);
                setRefreshing(false);
                return;
            }

            const productPromises = orderSnapshot.docs.map(async (orderDoc) => {
                const orderData = orderDoc.data();
                console.log("Processing order:", orderDoc.id, "with data:", JSON.stringify(orderData));

                // Skip if missing required fields
                if (!orderData.category || !orderData.id) {
                    console.log(`Order ${orderDoc.id} missing required fields:`, JSON.stringify(orderData));
                    return null;
                }

                const productRef = doc(db, 'products', 'categories', orderData.category, orderData.id);

                try {
                    const productSnap = await getDoc(productRef);

                    if (productSnap.exists()) {
                        return {
                            ...productSnap.data(),
                            CardId: orderDoc.id,
                            ...orderData,
                            status: orderData.status || 'Ordered'
                        };
                    } else {
                        console.log(`Product not found: category=${orderData.category}, id=${orderData.id}`);
                        // Return a placeholder item with available order data
                        return {
                            CardId: orderDoc.id,
                            ...orderData,
                            name: orderData.name || `Product #${orderData.id}`,
                            imageUrl: 'https://via.placeholder.com/100',
                            status: orderData.status || 'Ordered'
                        };
                    }
                } catch (error) {
                    console.error(`Error fetching product details:`, error);
                    return null;
                }
            });

            const products = (await Promise.all(productPromises)).filter(product => product !== null);
            console.log(`Processed ${products.length} valid order products`);

            // Sort orders by date descending (most recent first)
            products.sort((a, b) => {
                // Use explicit type assertion to treat a and b as OrderItem
                const aItem = a as OrderItem;
                const bItem = b as OrderItem;

                const aDate = aItem.date?.toDate ? aItem.date.toDate().getTime() : new Date(aItem.date || new Date()).getTime();
                const bDate = bItem.date?.toDate ? bItem.date.toDate().getTime() : new Date(bItem.date || new Date()).getTime();
                return bDate - aDate;
            });

            setitemList(products);
            console.log(`Set itemList with ${products.length} orders`);
        } catch (error) {
            console.error('Error fetching ordered items:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }
    if (loading || refreshing) {
        return (
            <SafeAreaView style={[styles.safeArea, isIOS && { marginTop: -normalize(15) }]}>
                <View style={styles.container}>
                    <View style={Platform.OS === 'android' ? { marginTop: 10 } : {}}>
                        {[1, 2, 3, 4].map((item) => (
                            <OrderCardSkeleton key={item} />
                        ))}
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    // Show empty state if: no items OR user not logged in
    if (itemList.length === 0 || !currentUser) {
        return (
            <SafeAreaView style={[styles.safeArea, isIOS && { marginTop: -normalize(15) }]}>
                <View style={styles.container}>

                    <View style={styles.emptymsg_container}>
                        <MaterialIcons name="shopping-bag" size={normalize(60)} color="#e0e0e0" />
                        <Text style={styles.emptymsg}>No orders yet</Text>
                        <Text style={styles.emptymsg_subtitle}>When you place orders, they will appear here</Text>
                        <TouchableOpacity
                            style={styles.shopNowButton
                            }
                            onPress={() => router.push('/')}
                        >
                            <Text style={styles.shopNowText}>Shop Now</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        )
    }

    return (
        <SafeAreaView style={[styles.safeArea, isIOS && { marginTop: -normalize(15) }]}>
            <View style={styles.container}>

                <FlatList
                    data={itemList
                    }
                    renderItem={({ item }) => <ProductBlockOrdered product={{ ...item, orderType: 'order' }} />}
                    keyExtractor={(item, index) => index.toString()}
                    refreshing={refreshing
                    }
                    onRefresh={refresh
                    }
                    ItemSeparatorComponent={() => <View style={{ height: 1 }} />}
                    contentContainerStyle={styles.listContainer
                    }
                />
            </View>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#ffffff',
        marginLeft: Platform.select({
            ios: -normalize(5),
            android: 0
        })
    },
    container: {
        flex: 1,
        backgroundColor: 'white',
        paddingTop: StatusBar.currentHeight ? StatusBar.currentHeight + 20 : 20,
        marginTop: isIOS ? normalize(-35) : normalize(-75), // Adjusted to reduce gap on Android
    },
    head_text: {
        paddingLeft: 20,
        fontSize: 28,
        color: Colors.light.primary,
        fontFamily: 'sora_sbold'
    },
    loading: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center'
    },
    emptymsg_container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: normalize(20)
    },
    emptymsg: {
        color: '#646b70',
        fontSize: normalize(18),
        fontFamily: 'sora',
        fontWeight: 'bold',
        marginTop: normalize(16)
    },
    emptymsg_subtitle: {
        color: Colors.light.primary,
        textAlign: 'center',
        fontSize: normalize(14),
        fontFamily: 'sora',
        marginTop: normalize(8),
        marginBottom: normalize(24)
    },
    shopNowButton: {
        backgroundColor: Colors.light.primary,
        paddingVertical: normalize(12),
        paddingHorizontal: normalize(24),
        borderRadius: normalize(8),
        marginTop: normalize(10)
    },
    shopNowText: {
        color: 'white',
        fontSize: normalize(16),
        fontFamily: 'sora',
        fontWeight: 'bold'
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sm,
        paddingTop: isIOS ? spacing.sm : spacing.xl,
        backgroundColor: '#fff',
        minHeight: normalize(50),
        paddingLeft: spacing.sm
    },
    androidHeader: {
        paddingTop: normalize(25),
        marginTop: normalize(10)
    },
    backButton: {
        paddingHorizontal: spacing.sm,
        justifyContent: 'center',
        minWidth: normalize(44),
        minHeight: normalize(44)
    },
    refreshButton: {
        padding: normalize(8),
        marginRight: normalize(10)
    },
    pageTitle: {
        flex: 1,
        fontSize: normalize(18),
        fontWeight: Platform.select({
            ios: '600',
            android: 'bold'
        }),
        color: '#646b70',
        textAlign: 'center',
        marginRight: normalize(0)
    },
    androidPageTitle: {
        textAlign: 'left',
        marginLeft: normalize(-5),
        marginTop: spacing.md + normalize(-1),
        fontSize: normalize(18)
    },
    listContainer: {
        paddingTop: 0,
        paddingBottom: spacing.md,
        paddingHorizontal: 0
    },
    headerBackButton: {
        marginLeft: 0,
        paddingHorizontal: 0,
    },
    headerRightButton: {
        padding: 5,
        marginTop: Platform.OS === 'android' ? 3 : 0,
    }
});