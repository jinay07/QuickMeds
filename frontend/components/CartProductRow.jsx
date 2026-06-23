import { useRouter } from 'expo-router';
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Dimensions, Animated, TouchableNativeFeedback, TouchableOpacity, Alert, Platform } from 'react-native';
import { doc, deleteDoc, getDocs, collection, getDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import QuantitySelector from './QuantitySelector';
import { Image } from 'expo-image';
import { useAuth } from '../contexts/AuthContext';

const { width } = Dimensions.get('window');

const CartProductRow = ({ product, onDelete, sendPrice }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const fadeAnim = useRef(new Animated.Value(0.3)).current;
  const { currentUser } = useAuth();

  const discard = () => {
    setTimeout(() => {
      Alert.alert("Discard", "Are you sure you want to discard this item?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Discard", onPress: () => {
            if (!currentUser) {
              console.error("User not logged in");
              return;
            }
            const docRef = doc(db, 'customers', currentUser.uid, 'cart', product.CardId);
            deleteDoc(docRef)
              .then(() => {
                onDelete();
              })
              .catch((error) => {
                console.error("Error removing document: ", error);
              });
          }
        }
      ]);
    }, 0);
  }

  const [seller, setSeller] = useState([]);
  useEffect(() => {
    const loadSeller = async () => {
      const seller_ = await fetchSellerForProduct(product.id);
      setSeller(seller_);
      setLoading(false)

      if (seller_ && seller_[0]?.price) {
        // Send the seller's price for this product to the parent
        const price = parseFloat(seller_[0].price) * parseInt(product.quantity);
        sendPrice(product.id, price);
      }
    }
    loadSeller()
  }, []);
  useEffect(() => {
    Animated.loop(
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
    ).start();
  }, [fadeAnim]);

  const fetchSellerForProduct = async (id) => {
    try {
      const pharmacyDoc = await getDoc(doc(db, 'pharmacies', product?.sellerid));
      if (!pharmacyDoc.exists()) return [];

      const pharmacyData = pharmacyDoc.data();
      const inventoryDoc = await getDoc(doc(db, 'pharmacies', product?.sellerid, 'inventory', id));
      
      if (!inventoryDoc.exists()) return [];
      
      const inventoryData = inventoryDoc.data();
      
      return [{
        sellerId: pharmacyDoc.id,
        name: pharmacyData.name || pharmacyData.businessName,
        mobile: pharmacyData.mobile || pharmacyData.contactPhone,
        location: pharmacyData.location || pharmacyData.coordinates,
        address: pharmacyData.address || pharmacyData.fullAddress,
        price: typeof inventoryData.price === 'number' ? inventoryData.price : parseFloat(inventoryData.price || '0'),
        stock: inventoryData.stockQuantity || inventoryData.stock,
        category: inventoryData.category || ''
      }];
    } catch (e) {
      console.error("Error fetching seller for cart:", e);
      return [];
    }
  };

  // Calculate discount percentage
  const discountPercentage = product.mrp && seller[0]?.price
    ? ((product.mrp - seller[0]?.price) / product.mrp * 100).toFixed(0) : 0;
  //format price to include ','
  const formatPrice = (price) => {
    return price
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
  return (
    <TouchableNativeFeedback
      onPress={() => router.push({
        pathname: '/productDetails',
        params: {
          id: product.id,
          category: product.category,
          name: product.name,
          company: product.company,
          imageUrl: product.imageUrl,
          des: product.des,
          mrp: product.mrp,
          packSize: product.packSize,
          requiresPrescription: product.requiresPrescription ? 'true' : 'false'
        }
      })}
    >
      <View style={styles.container}>
        <View style={styles.imageWrapper}>
          <Image source={{ uri: product.imageUrl }} style={styles.image} />
        </View>
        <View style={styles.details}>
          <Text style={styles.productName} numberOfLines={3}>{product.name}</Text>
          <Text style={styles.companyName}>by {product.company}</Text>
          {product.packSize && (
            <Text style={styles.packSizeText}>{product.packSize}</Text>
          )}
          {product.requiresPrescription && (
            <View style={styles.rxBadge}>
              <Text style={styles.rxBadgeText}>Prescription Required</Text>
            </View>
          )}

          <View style={styles.secondlastRow}>
            {seller[0]?.stock < product.quantity ?
              <Text style={styles.priceNotAvail}>out of stock</Text>
              :
              <Text style={styles.price}>
                ₹{formatPrice(seller[0]?.price * product.quantity)}{' '}
                {discountPercentage > 0 && (
                  <Text style={styles.crossedMRP}>{formatPrice(product.mrp * product.quantity)}</Text>
                )}
                {discountPercentage > 0 && (
                  <Text style={styles.discount}>
                    {' ▼'}{discountPercentage}%
                  </Text>
                )}
              </Text>
            }
            <Text style={styles.quantityText}>Qty: {product.quantity}</Text>
          </View>

          <View style={styles.bottomRow}>
            <Text style={styles.soldbytext} numberOfLines={1}>Sold by: {seller[0]?.name}</Text>
            <TouchableOpacity style={styles.discardButton} onPress={discard}>
              <Text style={styles.discardText}>Discard</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </TouchableNativeFeedback>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#fff',
    width: width,
    borderBottomWidth: 1,
    borderBottomColor: '#eeeeee'
  },
  imageWrapper: {
    padding: 10
  },
  image: {
    width: 100,
    height: 100,
    borderRadius: 10,
    marginRight: 15
  },
  details: {
    flex: 1
  },
  productName: {
    fontSize: 16,
    color: '#333',
    fontFamily: 'sora_sbold'
  },
  companyName: {
    fontSize: 13,
    color: '#666',
    marginVertical: 4,
    fontFamily: 'sora'
  },
  price: {
    marginTop: 10,
    fontSize: 16,
    color: 'black',
    fontFamily: 'sora_sbold'
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  secondlastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  soldbytext: {
    fontFamily: 'sora',
    fontSize: Platform.OS === 'android' ? 11 : 13,
    flexShrink: 1,
    marginRight: 10
  },
  discardText: {
    color: 'grey',
    fontFamily: 'sora',
    fontSize: Platform.OS === 'android' ? 12 : 14,
    marginRight: 10
  },
  quantityText: {
    fontSize: Platform.OS === 'android' ? 12 : 13,
    color: 'black',
    fontFamily: 'sora',
    marginRight: 10
  },
  priceNotAvail: {
    marginTop: 10,
    fontSize: 16,
    color: 'red',
    fontFamily: 'sora'
  },
  discount: {
    fontFamily: 'sora_sbold',
    fontSize: 13,
    color: 'green'
  },
  crossedMRP: {
    textDecorationLine: 'line-through',
    color: '#888888',
    fontSize: 13
  },
  shimmer: {
    backgroundColor: '#d9d9d9'
  },
  shimmerText: {
    height: 15,
    backgroundColor: '#d9d9d9',
    borderRadius: 4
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

export default CartProductRow;
