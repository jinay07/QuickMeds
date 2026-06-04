import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, ActivityIndicator, StyleSheet, Alert, TouchableOpacity, StatusBar, Dimensions, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../services/firebase';
import { collection, getDocs, deleteDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import OrderedProductRow from '../../components/OrderedProductRow';
import { Colors } from '../../constants/Colors';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter, useNavigation } from 'expo-router';
import BackButton from '@/components/BackButton';
import { OrderCardSkeleton } from '@/components/SkeletonTemplates';

// Responsive scaling (copy from Orders.tsx)
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';
const widthScale = SCREEN_WIDTH / 375;
const heightScale = SCREEN_HEIGHT / 812;
const scale = Math.min(widthScale, heightScale);
const normalize = (size: number) => {
  const newSize = size * scale;
  return Math.round(Platform.OS === 'ios' ? newSize : newSize * 1.0);
};
const spacing = {
  xs: normalize(4),
  sm: normalize(15),
  md: normalize(12),
  lg: normalize(24),
  xl: normalize(32)
};

interface SavedItem {
  CardId: string;
  id: string;
  category: string;
  name: string;
  company: string;
  des: string;
  imageUrl: string;
  mrp: number | null;
  price: number;
  quantity: number;
  date: any;
  status: string;
  inStock?: boolean; // Add optional inStock flag
};
export default function SavedForLater() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const navigation = useNavigation();
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Define fetchSaved function
  const fetchSaved = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'Users', currentUser.uid, 'SavedForLater'));
      // Map saved document data
      const items = snap.docs.map(d => {
        const sd = d.data();
        return {
          CardId: d.id,
          id: sd.id,
          category: sd.category,
          name: sd.name,
          company: sd.company,
          des: sd.des,
          imageUrl: sd.imageUrl,
          mrp: sd.mrp,
          price: sd.price,
          quantity: sd.quantity || 1,
          date: sd.date,
          status: sd.status || 'Saved',
          inStock: sd.inStock !== false, // Default to true unless explicitly false
        };
      });

      // Sort items by date
      items.sort((a, b) => {
        const aTime = a.date?.toDate ? a.date.toDate().getTime() : new Date(a.date).getTime();
        const bTime = b.date?.toDate ? b.date.toDate().getTime() : new Date(b.date).getTime();
        return bTime - aTime;
      });

      // Update stock status and prices for in-stock items only
      const updatedItems = await checkStockAndUpdatePrices(items);
      setSavedItems(updatedItems ?? items);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to load saved items');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Function to check stock status and fetch prices for in-stock products
  const checkStockAndUpdatePrices = async (items: SavedItem[]) => {
    if (!currentUser) return items;
    console.log(`Checking stock and prices for ${items.length} saved items`);
    const updatedItems: SavedItem[] = [...items];

    for (const item of updatedItems) {
      console.log(`Processing item: ${item.name}, current price: ${item.price}, mrp: ${item.mrp}`);

      // Check if this product is in stock with any seller
      const stockStatus = await checkProductInStock(item.id);
      console.log(`Stock status for ${item.name}: inStock=${stockStatus.inStock}, bestPrice=${stockStatus.bestPrice}`);

      item.inStock = stockStatus.inStock;

      // Update Firestore with stock status
      await updateDoc(doc(db, 'Users', currentUser.uid, 'SavedForLater', item.CardId), {
        inStock: stockStatus.inStock
      });

      // Update price based on stock status
      if (stockStatus.inStock) {
        // Always set a valid price for in-stock items
        let newPrice = 0;

        // First priority: Use best price from sellers if available
        if (stockStatus.bestPrice > 0) {
          newPrice = stockStatus.bestPrice;
          console.log(`Using seller price for ${item.name}: ${newPrice}`);
        }
        // Second priority: Use MRP if available
        else if (item.mrp && item.mrp > 0) {
          newPrice = item.mrp;
          console.log(`Using MRP as fallback for ${item.name}: ${newPrice}`);
        }
        // Third priority: Keep existing price if it's valid
        else if (item.price > 0) {
          newPrice = item.price;
          console.log(`Keeping existing price for ${item.name}: ${newPrice}`);
        }
        // Last resort: Set a default price
        else {
          newPrice = 9999; // Default price as last resort
          console.log(`Using default price for ${item.name}: ${newPrice}`);
        }

        // Only update if price has changed or was 0
        if (newPrice !== item.price || item.price === 0) {
          console.log(`Updating price for in-stock item: ${item.name} from ${item.price} to ${newPrice}`);

          // Update Firestore
          await updateDoc(doc(db, 'Users', currentUser.uid, 'SavedForLater', item.CardId), {
            price: newPrice
          });

          // Update local state
          item.price = newPrice;
        }
      } else {
        // Item is out of stock, set price to 0
        if (item.price !== 0) {
          console.log(`Setting price to 0 for out-of-stock item: ${item.name}`);

          // Update Firestore
          await updateDoc(doc(db, 'Users', currentUser.uid, 'SavedForLater', item.CardId), {
            price: 0
          });

          // Update local state
          item.price = 0;
        }
      }
    }

    return updatedItems;
  };

  // Check if a product is in stock with any seller and get best price
  const checkProductInStock = async (productId: string) => {
    try {
      console.log(`Checking stock for product ID: ${productId}`);

      let sellersSnapshot;
      try {
        sellersSnapshot = await getDocs(collection(db, 'sellers'));
      } catch (err) {
        console.warn('Failed to fetch sellers. defaulting to no stock check.', err);
        return { inStock: true, bestPrice: 0 }; // Assume true if we can't check
      }

      console.log(`Found ${sellersSnapshot.docs.length} sellers to check`);

      const prices: number[] = [];
      let inStock = false;
      let matchesFound = 0;

      for (const sellerDoc of sellersSnapshot.docs) {
        let productsSnapshot;
        try {
          productsSnapshot = await getDocs(collection(db, 'sellers', sellerDoc.id, 'products'));
        } catch (e) {
          console.log(`Failed to fetch products for seller ${sellerDoc.id}`);
          continue;
        }

        console.log(`Checking ${productsSnapshot.docs.length} products from seller ${sellerDoc.id}`);

        for (const productDoc of productsSnapshot.docs) {
          const productData = productDoc.data();

          if (!productData) continue;

          // More flexible ID matching - try both string and number comparisons
          const storedProductId = String(productData.productid || '').trim();
          const searchProductId = String(productId).trim();

          // Try to match either by direct ID or by productid field
          if ((storedProductId && storedProductId === searchProductId) ||
            productDoc.id === searchProductId) {

            matchesFound++;
            console.log(`Found product match: ${productData.name || 'unnamed'}, stock: ${productData.stock}, price: ${productData.price}`);

            // Check if product is in stock (stock > 0)
            const stockAvailable = Number(productData.stock) > 0;
            if (stockAvailable) {
              inStock = true;

              // Only add valid prices to our array
              const price = Number(productData.price);
              if (!isNaN(price) && price > 0) {
                prices.push(price);
                console.log(`Added valid price: ${price}`);
              }
            }
          }
        }
      }

      console.log(`Total product matches found: ${matchesFound}, valid prices: ${prices.length}`);

      // Find the best (lowest) price or default to 0
      const bestPrice = prices.length > 0 ? Math.min(...prices) : 0;
      console.log(`Best price found: ${bestPrice}`);

      return { inStock, bestPrice };
    } catch (error) {
      console.error('Error checking stock for product', productId, error);
      return { inStock: true, bestPrice: 0 }; // Default to true on error to avoid blocking
    }
  };

  useEffect(() => {
    navigation.setOptions({
      headerTitle: 'Saved For Later',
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
        <TouchableOpacity
          onPress={fetchSaved}
          disabled={refreshing || loading}
          style={styles.headerRightButton}
        >
          <MaterialIcons name="refresh" size={24} color="#1D9C93" />
        </TouchableOpacity>
      ),
      headerRightContainerStyle: {
        paddingRight: 15,
      },
    });
  }, [navigation, refreshing, loading]);

  useEffect(() => {
    if (!currentUser) return;
    fetchSaved();
  }, [currentUser]);

  const removeSaved = async (itemId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'Users', currentUser.uid, 'SavedForLater', itemId));
      setSavedItems(items => items.filter(i => i.CardId !== itemId));
    } catch (err) {
      console.error(err);
      setTimeout(() => Alert.alert('Error', 'Failed to remove saved item'), 0);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, isIOS && { marginTop: -normalize(15) }]}>
      <View style={styles.container}>


        {loading || refreshing ? (
          <View style={Platform.OS === 'android' ? { marginTop: 10 } : {}}>
            {[1, 2, 3, 4].map((item) => (
              <OrderCardSkeleton key={item} />
            ))}
          </View>
        ) : !savedItems.length ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No items saved for later.</Text>
          </View>
        ) : (
          <FlatList
            data={savedItems
            }
            keyExtractor={item => item.CardId
            }
            renderItem={({ item }) => (
              <View style={styles.itemContainer}>
                <TouchableOpacity onPress={() => router.push({
                  pathname: '/productDetails',
                  params: {
                    id: String(item.id),
                    category: String(item.category),
                    name: String(item.name),
                    company: String(item.company),
                    image: String(item.imageUrl),
                    des: String(item.des),
                    mrp: item.mrp != null ? String(item.mrp) : ''
                  }
                })}>
                  <OrderedProductRow
                    product={{
                      ...item,
                      // Pass a special flag for styling out of stock items
                      outOfStock: !item.inStock,
                      // Format the status text
                      status: item.inStock
                        ? `${item.status} (In Stock)`
                        : `${item.status} (Out of Stock)`
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => removeSaved(item.CardId)}
                    style={styles.discardContainer
                    }
                  >
                    <MaterialIcons name="delete-outline" size={normalize(25)} color={Colors.light.primary} />
                  </TouchableOpacity>
                </TouchableOpacity>
              </View>
            )}
            contentContainerStyle={styles.list
            }
            ItemSeparatorComponent={() => <View style={{ height: 1 }} />}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
    marginLeft: Platform.select({ ios: -normalize(5), android: 0 })
  },
  container: {
    flex: 1,
    backgroundColor: 'white',
    paddingTop: StatusBar.currentHeight ? StatusBar.currentHeight + spacing.sm : spacing.sm,
    marginTop: isIOS ? -normalize(35) : -normalize(70)
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    backgroundColor: '#fff',
    minHeight: normalize(20),
    paddingLeft: spacing.sm,
    marginTop: normalize(3)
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
  headerBackButton: {
    marginLeft: 0,
    paddingHorizontal: 0,
  },
  headerRightButton: {
    padding: 5,
    marginTop: Platform.OS === 'android' ? 3 : 0,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  emptyText: {
    color: Colors.light.primary,
    fontSize: normalize(15),
    fontFamily: 'sora'
  },
  list: {
    paddingBottom: spacing.lg,
    paddingTop: 0
  },
  itemContainer: {
    position: 'relative',
    marginVertical: 0
  },
  discardContainer: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.sm,
    padding: spacing.xs
  }
});
