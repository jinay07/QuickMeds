import { useRouter } from 'expo-router';
import { View, Text, StyleSheet, Dimensions, TouchableNativeFeedback, Animated } from 'react-native';
import { Image } from 'expo-image';
import { collection, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../services/firebase';
import React, { useEffect, useState, useRef } from 'react';
import { getDistance } from 'geolib';

const { width } = Dimensions.get('window');

const ProductRowCard = ({ products }) => {
  const router = useRouter();
  const [seller, setSeller] = useState([]);
  const [loading, setLoading] = useState(true);
  const fadeAnim = useRef(new Animated.Value(0.3)).current;
  const animationRef = useRef(null);

  useEffect(() => {
    const loadSellers = async () => {
      try {
        const sellers = await fetchSellersForProduct(products.id);
        setSeller(sellers);
      } catch (error) {
        console.error("Error loading sellers:", error);
      } finally {
        setLoading(false);
      }
    };
    loadSellers();
  }, [products.id]);

  useEffect(() => {
    // Start animation
    animationRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true
        }),
        Animated.timing(fadeAnim, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true
        })])
    );

    animationRef.current.start();

    // Cleanup function to stop animation
    return () => {
      if (animationRef.current) {
        animationRef.current.stop();
      }
    };
  }, [fadeAnim]);

  const fetchSellersForProduct = async (productId) => {
    try {
      const { collectionGroup } = require('firebase/firestore');
      const { getAuth } = require('firebase/auth');
      const { doc, getDoc } = require('firebase/firestore');
      
      const auth = getAuth();
      let coords = null;
      if (auth.currentUser) {
        const userDoc = await getDoc(doc(db, 'customers', auth.currentUser.uid));
        if (userDoc.exists() && userDoc.data().location) {
          coords = { latitude: userDoc.data().location.latitude, longitude: userDoc.data().location.longitude };
        }
      }

      const q = query(
        collectionGroup(db, 'inventory'),
        where('medicineId', '==', String(productId))
      );
      
      const inventorySnapshot = await getDocs(q);
      let sellers = [];
      const pharmacyPromises = [];

      inventorySnapshot.forEach((inventoryDoc) => {
        const inventoryData = inventoryDoc.data();
        if (Number(inventoryData.stockQuantity || inventoryData.stock) > 0) {
          const pharmacyRef = inventoryDoc.ref.parent.parent;
          if (pharmacyRef) {
            pharmacyPromises.push(
              getDoc(pharmacyRef).then((pharmacySnap) => {
                if (pharmacySnap.exists()) {
                  const pharmacyData = pharmacySnap.data();
                  sellers.push({
                    sellerId: pharmacySnap.id,
                    name: pharmacyData.name || pharmacyData.businessName,
                    mobile: pharmacyData.mobile || pharmacyData.contactPhone,
                    location: pharmacyData.location || pharmacyData.coordinates,
                    price: typeof inventoryData.price === 'number' ? inventoryData.price : parseFloat(inventoryData.price || '0'),
                    stock: inventoryData.stockQuantity || inventoryData.stock,
                    category: inventoryData.category || ''
                  });
                }
              }).catch((e) => {
                console.log(`Error checking pharmacy ${pharmacyRef.path}:`, e);
              })
            );
          }
        }
      });

      await Promise.all(pharmacyPromises);

      if (coords) {
        sellers = sellers.filter(seller => {
          if (!seller.location) return false;
          const distance = getDistance(
            coords,
            { latitude: seller.location.latitude, longitude: seller.location.longitude }
          ) / 1000;
          return distance <= 10;
        });
      }

      sellers.sort((a, b) => a.price - b.price);
      return sellers;
    } catch (error) {
      console.error("Error in fetchSellersForProduct:", error);
      return [];
    }
  };

  const handleProductPress = () => {
    try {
      // Add a small delay to prevent navigation conflicts
      setTimeout(() => {
        router.push({
          pathname: '/productDetails',
          params: {
            id: products.id,
            category: products.category,
            name: products.name,
            company: products.company,
            imageUrl: products.imageUrl,
            description: products.description,
            mrp: products.mrp,
            packSize: products.packSize,
            requiresPrescription: products.requiresPrescription ? 'true' : 'false'
          }
        });
      }, 10);
    } catch (error) {
      console.error("Navigation error:", error);
      // Try alternative navigation as fallback
      setTimeout(() => {
        try {
          router.replace({
            pathname: '/productDetails',
            params: {
              id: products.id,
              category: products.category,
              name: products.name,
              company: products.company,
              imageUrl: products.imageUrl,
              description: products.description,
              mrp: products.mrp,
              packSize: products.packSize,
              requiresPrescription: products.requiresPrescription ? 'true' : 'false'
            }
          });
        } catch (secondError) {
          console.error("Second navigation attempt failed:", secondError);
          // Last resort navigation
          router.back();
          setTimeout(() => {
            router.push('/productDetails');
          }, 100);
        }
      }, 100);
    }
  };

  if (loading) {
    return (
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        <View style={styles.imageWrapper}>
          <View style={[styles.image, styles.shimmer]} />
        </View>
        <View style={styles.details}>
          <View style={[styles.shimmerText, { width: '80%' }]} />
          <View style={[styles.shimmerText, { width: '40%', marginTop: 8 }]} />
          <View style={[styles.shimmerText, { width: '30%', marginTop: 16 }]} />
        </View>
      </Animated.View>
    );
  }
  // Calculate discount percentage
  const discountPercentage = products.mrp && seller[0]?.price
    ? ((products.mrp - seller[0]?.price) / products.mrp * 100).toFixed(0) : 0;
  //format price to include ','
  const formatPrice = (price) => {
    return price
  };

  return (
    <TouchableNativeFeedback
      onPress={handleProductPress
      }
    >
      <View style={styles.container}>
        <View style={styles.imageWrapper}>
          <Image source={{ uri: products.imageUrl }} style={styles.image} />
        </View>
        <View style={styles.details}>
          <Text style={styles.productName} numberOfLines={2} ellipsizeMode="tail">
            {products.name}
          </Text>
          <Text style={styles.companyName} numberOfLines={1} ellipsizeMode="tail">
            by {String(products.company).replace(';', '')}
          </Text>
          {products.packSize && (
            <Text style={styles.packSizeText}>{products.packSize}</Text>
          )}
          {products.requiresPrescription && (
            <View style={styles.rxBadge}>
              <Text style={styles.rxBadgeText}>Prescription Required</Text>
            </View>
          )}
          {seller.length === 0 ? (
            <Text style={styles.priceNotAvail}>out of stock</Text>
          ) : (
            <View style={styles.priceContainer}>
              <Text style={styles.price} numberOfLines={1}>
                ₹{formatPrice(seller[0]?.price)}
              </Text>
              {discountPercentage > 0 && (
                <View style={styles.discountContainer}>
                  <Text style={styles.crossedMRP} numberOfLines={1}>
                    {formatPrice(products.mrp)}
                  </Text>
                  <Text style={styles.discount}>
                    {' ▼'}{discountPercentage}%
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    </TouchableNativeFeedback>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 10,
    backgroundColor: '#fff',
    width: width - 30,
    borderBottomWidth: 1,
    borderBottomColor: '#eeeeee',
    marginHorizontal: 15,
    paddingLeft: 15
  },
  imageWrapper: {
    padding: 0,
    marginRight: 10
  },
  image: {
    width: 80,
    height: 80,
    borderRadius: 8
  },
  details: {
    flex: 1,
    paddingVertical: 5,
    justifyContent: 'space-between',
    overflow: 'hidden'
  },
  productName: {
    fontSize: 15,
    color: '#333',
    fontFamily: 'sora_sbold',
    marginBottom: 4,
    flexShrink: 1,
    paddingRight: 5
  },
  companyName: {
    fontSize: 13,
    color: '#666',
    marginVertical: 2,
    fontFamily: 'sora'
  },
  priceContainer: {
    flexDirection: 'column',
    marginTop: 6
  },
  price: {
    fontSize: 16,
    color: 'black',
    fontFamily: 'sora_sbold'
  },
  priceNotAvail: {
    marginTop: 6,
    fontSize: 16,
    color: 'red',
    fontFamily: 'sora'
  },
  discountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2
  },
  shimmer: {
    backgroundColor: '#d9d9d9'
  },
  shimmerText: {
    height: 15,
    backgroundColor: '#d9d9d9',
    borderRadius: 4
  },
  discount: {
    fontFamily: 'sora_sbold',
    fontSize: 13,
    color: 'green',
    marginLeft: 5
  },
  crossedMRP: {
    textDecorationLine: 'line-through',
    color: '#888888',
    fontSize: 13
  },
  packSizeText: {
    fontSize: 12,
    color: '#888',
    fontFamily: 'sora',
    marginTop: 2
  },
  rxBadge: {
    backgroundColor: '#ffebee',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#ffcdd2'
  },
  rxBadgeText: {
    color: '#d32f2f',
    fontSize: 10,
    fontFamily: 'sora_sbold'
  }
});

export default ProductRowCard;