import { StyleSheet, Text, View, FlatList, Image, TouchableOpacity, Alert, ScrollView, ActivityIndicator, Pressable, Platform } from 'react-native';
import React, { useEffect, useState, useCallback } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { Colors } from '@/constants/Colors';
import QuantitySelector from '@/components/QuantitySelector';
import { collection, addDoc, getDocs, setDoc, doc, getDoc, query, where, updateDoc } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { GeoPoint } from 'firebase/firestore';
import { getDistance } from 'geolib';
import CartBadgeIcon from '@/components/CartBadgeIcon';
import BackButton from '@/components/BackButton';
import { useAuth } from '../../contexts/AuthContext';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { calculateDeliveryWindow, calculateTravelDuration } from '../../utils/delivery';

// Define Seller type
interface Seller {
  sellerId: string;
  name: string;
  price: number;
  location: string;
  address: string;
  mobile: string;
  stock: number;
  category: string;
  geoPoint: GeoPoint;
}

const ProductDetail = () => {
  const { id, category, name, company, imageUrl, description, mrp, packSize, requiresPrescription } = useLocalSearchParams();
  const [quantity, setQuantity] = useState(1);
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [selectedSeller, setSelectedSeller] = useState<Seller | null>(null);
  const [userCoordinates, setUserCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [seller, setSeller] = useState<Seller[]>([]);

  // Fetch the user's coordinates from Firestore
  const fetchUserCoordinates = async () => {
    try {
      // Use currentUser.uid if available, fallback to '1'
      const userId = currentUser?.uid || '1';

      if (currentUser?.uid) {
        // 1. Try fetching saved addresses first
        const addressSnap = await getDocs(collection(db, 'customers', userId, 'addresses'));
        if (!addressSnap.empty) {
          const addressList = addressSnap.docs.map(d => d.data());
          // Prioritize: 1. isDefault 2. Home 3. First available
          const defaultAddr = addressList.find(a => a.isDefault) || 
                              addressList.find(a => a.type?.toLowerCase() === 'home') || 
                              addressList[0];
                              
          if (defaultAddr && defaultAddr.location) {
             const lat = defaultAddr.location.latitude || defaultAddr.location._lat;
             const lng = defaultAddr.location.longitude || defaultAddr.location._long;
             
             if (lat !== undefined && lng !== undefined) {
               setUserCoordinates({ latitude: lat, longitude: lng });
               return { latitude: lat, longitude: lng };
             }
          }
        }
      }

      // 2. Fallback to device location stored on user doc
      const userDoc = await getDoc(doc(db, 'customers', userId));
      const userData = userDoc.data();
      if (userData && userData.location) {
        const lat = userData.location.latitude || userData.location._lat;
        const lng = userData.location.longitude || userData.location._long;
        
        if (lat !== undefined && lng !== undefined) {
          setUserCoordinates({ latitude: lat, longitude: lng });
          return { latitude: lat, longitude: lng };
        }
      }
    } catch (error) {
      console.error('Error fetching user coordinates:', error);
    }
    return null;
  };

  // Fetch seller data for the product using the new schema and collectionGroup
  const fetchSellersForProduct = async (productId: any) => {
    try {
      const { collectionGroup } = require('firebase/firestore');
      const q = query(
        collectionGroup(db, 'inventory'),
        where('medicineId', '==', String(productId))
      );
      
      const inventorySnapshot = await getDocs(q);
      const sellers: Seller[] = [];
      const pharmacyPromises: Promise<void>[] = [];

      inventorySnapshot.forEach((inventoryDoc) => {
        const inventoryData = inventoryDoc.data() as any;
        if (Number(inventoryData.stockQuantity || inventoryData.stock) > 0) {
          // Get the pharmacy ID from the document reference path
          // Document path is pharmacies/{pharmacyId}/inventory/{medicineId}
          const pharmacyRef = inventoryDoc.ref.parent.parent;
          if (pharmacyRef) {
            pharmacyPromises.push(
              getDoc(pharmacyRef).then((pharmacySnap) => {
                if (pharmacySnap.exists()) {
                  const pharmacyData = pharmacySnap.data();
                  sellers.push({
                    sellerId: pharmacySnap.id,
                    name: pharmacyData.name,
                    mobile: pharmacyData.contactPhone,
                    location: pharmacyData.location,
                    address: pharmacyData.address,
                    price: typeof inventoryData.price === 'number' ? inventoryData.price : parseFloat(inventoryData.price || '0'),
                    stock: inventoryData.stockQuantity || inventoryData.stock,
                    category: inventoryData.category || '',
                    geoPoint: pharmacyData.coordinates || pharmacyData.location,
                  });
                }
              }).catch((e) => {
                console.error("Permission error reading parent document:", pharmacyRef.path, e);
              })
            );
          }
        }
      });

      await Promise.all(pharmacyPromises);
      return sellers;
    } catch (error) {
      console.error("Error in fetchSellersForProduct:", error);
      return [];
    }
  };

  // Save for Later functionality
  const handleSaveForLater = useCallback(async () => {
    if (!currentUser) {
      setTimeout(() => Alert.alert('Please log in to save items'), 0);
      return;
    }
    const savedDocRef = doc(db, 'customers', currentUser.uid, 'savedItems', id as string);
    // Prevent duplicates
    const existingDoc = await getDoc(savedDocRef);
    if (existingDoc.exists()) {
      setTimeout(() => Alert.alert('Product already saved'), 0);
      return;
    }
    try {
      // Check if product is in stock with any seller and get the best price
      let inStock = false;
      let bestPrice = 0;

      if (seller.length > 0) {
        // Check if any seller has stock > 0
        const availableSellers = seller.filter(s => s.stock > 0);
        inStock = availableSellers.length > 0;

        if (inStock) {
          // Sort available sellers by price to get the best price
          const sortedSellers = [...availableSellers].sort((a, b) => a.price - b.price);
          bestPrice = sortedSellers[0].price;
        }
      }

      // For in-stock products without a price, try using MRP as fallback
      if (inStock && bestPrice === 0 && mrp) {
        bestPrice = parseFloat(mrp as string);
      }

      // Save all required fields, including id/category and stock status
      const dataToSave: any = {
        id: (id as string) || '',
        category: (category as string) || '',
        company: (company as string) || '',
        description: (description as string) || '',
        imageUrl: (imageUrl as string) || '',
        name: (name as string) || '',
        mrp: mrp ? parseFloat(mrp as string) : null,
        price: inStock ? bestPrice : 0, // Set price to 0 for out-of-stock items
        quantity: 1,
        date: new Date(),
        status: 'Saved',
        inStock: inStock
      };
      await setDoc(savedDocRef, dataToSave);
      setTimeout(() => Alert.alert('Saved for Later'), 0);
    } catch (err) {
      console.error(err);
      setTimeout(() => Alert.alert('Error', 'Failed to save for later'), 0);
    }
  }, [currentUser, id, category, company, description, imageUrl, name, mrp, seller]);

  useEffect(() => {
    navigation.setOptions &&
      navigation.setOptions({
        headerTitle: 'Detail',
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
        headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
        
        headerRight: () => (
          <View style={styles.headerRightContainer}>
            {currentUser && (
              <TouchableOpacity onPress={handleSaveForLater} style={[styles.headerIconButton, Platform.OS === 'android' && { transform: [{ translateX: 18 }] }, Platform.OS === 'ios' && { transform: [{ translateX: 6 }] }]}>
                <MaterialIcons name="bookmark-border" size={24} color={Colors.light.primary} />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.headerIconButton, Platform.OS === 'android' && { transform: [{ translateX: 10 }] }]}>
              <CartBadgeIcon imgWidth={23} imgHeight={23} colors={Colors.light.primary} />
            </TouchableOpacity>
          </View>
        ),
        headerRightContainerStyle: {
          paddingRight: 15,
        },
      });
  }, [navigation, currentUser, handleSaveForLater]);

  // Load sellers and user coordinates
  useEffect(() => {
    const loadSellersAndUserLocation = async () => {
      try {
        const coords = await fetchUserCoordinates();
        let sellers = await fetchSellersForProduct(id);

        let maxRadius = 10;
        let isUserInServiceArea: boolean | null = null; // null means guest/unknown

        // 1. Fetch Global Settings for Max Radius
        try {
          const settingsDoc = await getDoc(doc(db, 'settings', 'global'));
          if (settingsDoc.exists() && settingsDoc.data().deliveryRadiusKm) {
            maxRadius = Number(settingsDoc.data().deliveryRadiusKm);
          }
        } catch (e) {
          console.error("Failed to load global settings", e);
        }

        // 2. Fetch User's Pincode & Check Service Area
        if (currentUser?.uid) {
          try {
            const addrSnap = await getDocs(collection(db, 'customers', currentUser.uid, 'addresses'));
            if (!addrSnap.empty) {
              const userPincode = addrSnap.docs[0].data().pincode;
              
              // Fetch all Service Areas to find a match (since pincode is now a comma-separated string)
              const areaSnap = await getDocs(collection(db, 'serviceAreas'));
              const matchingArea = areaSnap.docs.find(doc => {
                const areaData = doc.data();
                if (areaData.isActive === false) return false;
                const pList = areaData.pincode ? String(areaData.pincode).split(',').map(p => p.trim()) : [];
                return pList.includes(String(userPincode));
              });

              if (matchingArea) {
                isUserInServiceArea = true;
              } else {
                isUserInServiceArea = false;
              }
            }
          } catch (e) {
            console.error("Failed to load user address or service area", e);
          }
        }

        // 3. Filter sellers by pure radius
        if (coords) {
          sellers = sellers.filter(seller => {
            if (!seller.geoPoint) return false;

            // If user's pincode is not in any active service area, block delivery (Out of Stock)
            if (isUserInServiceArea === false) {
              return false; 
            }

            // Pure Radius Check (no manual mapping required!)
            const distance = getDistance(
              coords,
              { latitude: seller.geoPoint.latitude, longitude: seller.geoPoint.longitude }
            ) / 1000;
            
            return distance <= maxRadius; 
          });
        }

        setSeller(sellers);
        if (sellers.length > 0) {
          sellers.sort((a, b) => a.price - b.price);
          const bestSeller = sellers[0];
          setSelectedSeller(bestSeller);
        } else {
          setSelectedSeller(null);
        }
      } catch (error) {
        console.error("Error loading product details:", error);
        setTimeout(() => Alert.alert("Error", "Failed to load product information. Please check your connection."), 0);
      } finally {
        setLoading(false);
      }
    };
    loadSellersAndUserLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Function to calculate the distance between two sets of coordinates
  const calculateDistance = (sellerGeoPoint: GeoPoint) => {
    if (userCoordinates && sellerGeoPoint) {
      const sellerCoordinates = {
        latitude: sellerGeoPoint.latitude,
        longitude: sellerGeoPoint.longitude,
      };
      const distance = getDistance(userCoordinates, sellerCoordinates);
      return distance / 1000; // Convert distance to kilometers
    }
    return null; // Return null if userCoordinates is not yet set
  };

  // Add to cart functionality
  const add2cart = async (): Promise<void> => {
    try {
      if (!currentUser) {
        setTimeout(() => Alert.alert('Please log in', 'You need to be logged in to add items to cart'), 0);
        return;
      }

      const cartSnapshot = await getDocs(collection(db, 'customers', currentUser.uid, 'cart'));
      const existingCartItem = cartSnapshot.docs.find((docSnap) => {
        const data = docSnap.data();
        return data.id === id && data.sellerid === selectedSeller?.sellerId;
      });

      if (existingCartItem) {
        const existingData = existingCartItem.data();
        await updateDoc(existingCartItem.ref, {
          quantity: Number(existingData.quantity || 1) + Number(quantity || 1)
        });
        setTimeout(() => Alert.alert('Cart Updated', 'Additional quantity added to your cart'), 0);
        return;
      }

      await addDoc(collection(db, 'customers', currentUser.uid, 'cart'), {
        id: (id as string) || '',
        medicineId: (id as string) || '', // Added to align with new schema
        category: (category as string) || '',
        quantity: quantity || 1,
        sellerid: selectedSeller?.sellerId || '',
      });

      setTimeout(() => Alert.alert('Added to Cart', 'Item successfully added to cart'), 0);
    } catch (error) {
      console.error('Error saving document: ', error);
      setTimeout(() => Alert.alert('Error', 'Failed to add item to cart'), 0);
    }
  };

  // If data is still loading, show ActivityIndicator
  if (loading) {
    return <ActivityIndicator size="large" color="#000000" style={styles.loading} />;
  }

  // Calculate discount percentage
  const discountPercentage =
    mrp && selectedSeller?.price
      ? (
        ((parseFloat(mrp as string) - Number(selectedSeller?.price)) /
          parseFloat(mrp as string)) *
        100
      ).toFixed(0)
      : '0.0';

  // Format price to include commas
  const formatPrice = (price: number) => {
    if (typeof price !== 'number' || isNaN(price)) return '';
    return price.toLocaleString();
  };

  const getDeliveryTimeStr = (distance: number) => {
    const travelTime = calculateTravelDuration(distance);
    const window = calculateDeliveryWindow(travelTime);
    return window.formatted;
  };
  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <Image source={{ uri: imageUrl as string }} style={styles.image} />
        <View style={styles.contentContainer}>
          <View style={styles.headerRow}>
            <Text style={styles.name}>{name}</Text>
          </View>
          <Text style={styles.name_company}>by {String(company).replace(';', '')}</Text>
          {packSize && (
            <Text style={styles.packSizeText}>Pack Size: {packSize}</Text>
          )}
          {requiresPrescription === 'true' && (
            <View style={styles.rxBadge}>
              <Text style={styles.rxBadgeText}>⚠️ Prescription Required</Text>
            </View>
          )}
          <View style={styles.price_quantity_cont}>
            {seller.length === 0 || !selectedSeller ? (
              <Text style={styles.priceNotAvail}>out of stock</Text>
            ) : (
              <Text style={styles.price}>
                ₹{formatPrice(selectedSeller?.price)}{' '}
                {mrp &&
                  selectedSeller?.price &&
                  parseFloat(discountPercentage) > 0 && (
                    <Text style={styles.crossedMRP}>
                      {"MRP: " + formatPrice(parseFloat(mrp as string))}
                    </Text>
                  )}
                {parseFloat(discountPercentage) > 0 && (
                  <Text style={styles.discount}>
                    {' ▼'}
                    {discountPercentage}%
                  </Text>
                )}
              </Text>
            )}
            <QuantitySelector count={quantity} onCountChange={setQuantity} />
          </View>

          <View style={styles.about_cont}>
            <Text style={styles.about_head}>About</Text>
            <Text style={styles.about_txt}>{description}</Text>
          </View>

          <View style={styles.sellers_container}>
            <Text style={styles.sellers_head}>Available Sellers</Text>

            <FlatList
              data={seller}
              renderItem={({ item }) => {
                const distance = calculateDistance(item.geoPoint);
                return (
                  <TouchableOpacity
                    style={[
                      styles.seller_block,
                      selectedSeller?.sellerId === item?.sellerId && styles.selected_seller,
                    ]}
                    onPress={() => setSelectedSeller(item)}
                  >
                    <View style={styles.seller_row}>
                      <Text style={styles.seller_name} numberOfLines={1}>{item.name}</Text>
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text style={styles.seller_price} numberOfLines={1}>
                          ₹{formatPrice(item?.price)}{' '}
                          {mrp &&
                            typeof mrp === 'string' &&
                            (item?.price / parseFloat(mrp)) * 100 > 0 && (
                              <Text style={styles.crossedMRP}>
                                {formatPrice(parseFloat(mrp))}
                              </Text>
                            )}
                          {mrp &&
                            typeof mrp === 'string' &&
                            (item?.price / parseFloat(mrp)) * 100 > 0 && (
                              <Text style={styles.discount}>
                                {' ▼'}
                                {((1 - item?.price / parseFloat(mrp)) * 100).toFixed(0)}%
                              </Text>
                            )}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.seller_row}>
                      <Text style={styles.seller_detail}>
                        Distance:{' '}
                        {distance !== null
                          ? distance.toFixed(2) + ' km'
                          : 'Calculating...'}
                      </Text>
                      <Text style={styles.seller_detail}>
                        Est. Delivery:{' '}
                        {distance !== null
                          ? getDeliveryTimeStr(distance)
                          : 'Calculating...'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              }}
              keyExtractor={(item) => item.sellerId}
              scrollEnabled={false}
            />
          </View>
        </View>
      </ScrollView >

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
        {selectedSeller && selectedSeller.sellerId ? (
          <TouchableOpacity style={styles.button} onPress={add2cart}>
            <Text style={styles.buttonText}>Add to Cart</Text>
          </TouchableOpacity>
        ) : (
          <Pressable style={styles.buttondisabled}>
            <Text style={styles.buttonText}>Out of Stock</Text>
          </Pressable>
        )}
      </View>
    </View >
  );
};

export default ProductDetail;

const styles = StyleSheet.create({
  iconButton: {
    padding: 10,
  },
  icon: {
    marginTop: 3,
    width: 22,
    height: 22,
    tintColor: '#000',
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    backgroundColor: 'white',
    flex: 1,
  },
  mainWrapper: {
    // padding: 20, // Moved to ScrollView contentContainer for paddingBottom support
  },
  image: {
    alignSelf: 'center',
    width: '80%',
    height: undefined,
    aspectRatio: 1,
    marginVertical: 30,
    marginTop: 10,
  },
  contentContainer: { // New wrapper for internal padding
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  name: {
    fontFamily: 'sora_sbold',
    fontSize: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  name_company: {
    fontFamily: 'sora',
    fontSize: 13,
    color: '#666',
  },
  price: {
    fontFamily: 'sora_sbold',
    fontSize: 20,
    color: 'black',
  },
  priceNotAvail: {
    fontFamily: 'sora',
    fontSize: 20,
    color: 'red',
  },
  price_quantity_cont: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  about_cont: {
    marginTop: 30,
  },
  about_head: {
    fontFamily: 'sora_sbold',
    fontSize: 18,
  },
  about_txt: {
    marginTop: 10,
    fontFamily: 'sora_light',
    fontSize: 14,
    color: '#717171',
    lineHeight: 25,
  },
  sellers_container: {
    marginVertical: 30,
  },
  sellers_head: {
    fontFamily: 'sora_sbold',
    fontSize: 18,
    marginBottom: 15,
  },
  seller_block: {
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
    backgroundColor: '#f0f0f0',
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 7,
  },
  seller_row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 24,
  },
  selected_seller: {
    borderColor: Colors.light.primary,
  },
  seller_name: {
    fontFamily: 'sora_sbold',
    fontSize: 16,
    flex: 0,
    flexShrink: 1,
    marginRight: 8,
  },
  seller_price: {
    fontFamily: 'sora_sbold',
    fontSize: 16,
  },
  seller_detail: {
    fontFamily: 'sora',
    fontSize: Platform.OS === 'android' ? 12 : 14,
    color: '#666',
    flex: 1,
    flexWrap: 'wrap',
  },
  button: {
    backgroundColor: Colors.light.primary,
    padding: 15,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },
  buttondisabled: {
    backgroundColor: Colors.light.grey2,
    padding: 15,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: -3,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    justifyContent: 'center',
    fontFamily: 'sora',
  },
  discount: {
    fontFamily: 'sora_sbold',
    fontSize: 16,
    color: 'green'
  },
  packSizeText: {
    fontSize: 13,
    color: '#666',
    fontFamily: 'sora',
    marginTop: 4,
  },
  rxBadge: {
    backgroundColor: '#ffebee',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#ffcdd2'
  },
  rxBadgeText: {
    color: '#d32f2f',
    fontSize: 12,
    fontFamily: 'sora_sbold'
  },
  crossedMRP: {
    fontFamily: 'sora',
    textDecorationLine: 'line-through',
    color: '#888888',
    fontSize: 14,
  },
  headerBackButton: {
    marginLeft: 0,
    paddingHorizontal: 0,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: Platform.OS === 'android' ? 0 : -7,
  },
  headerIconButton: {
    padding: 0,
    margin: 0,
  },
  headerRightContainerStyle: {
    paddingRight: 15,
  },
});