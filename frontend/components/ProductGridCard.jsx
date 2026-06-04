import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../services/firebase';
import { Colors } from '../constants/Colors';

const ProductGridCard = ({ products }) => {
  const router = useRouter();
  const [seller, setSeller] = useState([]);

  useEffect(() => {
    const loadSellers = async () => {
      const sellers = await fetchSellersForProduct(products.id);
      setSeller(sellers);
    };
    loadSellers();
  }, [products.id]);

  const fetchSellersForProduct = async (productId) => {
    try {
      const { getAuth } = require('firebase/auth');
      const { doc, getDoc } = require('firebase/firestore');
      const { getDistance } = require('geolib');
      const auth = getAuth();
      let coords = null;
      if (auth.currentUser) {
        const userDoc = await getDoc(doc(db, 'Users', auth.currentUser.uid));
        if (userDoc.exists() && userDoc.data().location) {
          coords = { latitude: userDoc.data().location.latitude, longitude: userDoc.data().location.longitude };
        }
      }

      const sellersSnapshot = await getDocs(collection(db, 'sellers'));
      let sellers = [];
      const fetchPromises = sellersSnapshot.docs.map(async (docSnap) => {
        try {
          const sellerData = docSnap.data();
          const searchValues = [String(productId)];
          const numId = Number(productId);
          if (!isNaN(numId)) {
            searchValues.push(numId);
          }

          const q = query(
            collection(db, 'sellers', docSnap.id, 'products'),
            where('productid', 'in', searchValues)
          );

          const productRef = await getDocs(q);

          productRef.forEach((productDoc) => {
            if (Number(productDoc.data().stock) > 0) {
              sellers.push({
                sellerId: docSnap.id,
                name: sellerData.name,
                mobile: sellerData.mobile,
                location: sellerData.location,
                price: productDoc.data().price,
                stock: productDoc.data().stock,
                category: productDoc.data().category
              });
            }
          });
        } catch (e) {
          console.log(`Error checking seller ${docSnap.id}:`, e);
        }
      });

      await Promise.all(fetchPromises);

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

  // Calculate discount percentage
  const discountPercentage =
    products.mrp && seller[0]?.price
      ? ((products.mrp - seller[0]?.price) / products.mrp * 100).toFixed(0)
      : 0;

  const formatPrice = (price) => {
    return price;
  };

  return (
    <TouchableOpacity
      onPress={() =>
        router.push({
          pathname: '/productDetails',
          params: {
            id: products.id,
            category: products.category,
            name: products.name,
            company: products.company,
            image: products.imageUrl,
            des: products.des,
            mrp: products.mrp
          }
        })
      }
      style={styles.container
      }
    >
      <View style={styles.imageContainer}>
        <Image source={{ uri: products.imageUrl }} style={styles.image} contentFit="contain" />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.name} numberOfLines={2} ellipsizeMode="tail">
          {products.name}
        </Text>
        <Text style={{ fontFamily: 'sora', fontSize: 10, color: '#666' }} numberOfLines={1}>
          by {String(products.company).replace(';', '')}
        </Text>
        {seller.length === 0 ? (
          <Text style={styles.priceNotAvail}>out of stock</Text>
        ) : (
          <View style={styles.priceContainer}>
            <Text style={styles.price} numberOfLines={1}>
              ₹{formatPrice(seller[0]?.price)}
            </Text>
            {discountPercentage > 0 && (
              <View style={styles.discountRow}>
                <Text style={styles.crossedMRP} numberOfLines={1}>
                  {formatPrice(products.mrp)}
                </Text>
                <Text style={styles.discount}>{' ▼'}{discountPercentage}%</Text>
              </View>
            )}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default ProductGridCard;

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    padding: 10,
    flex: 1,
    borderRadius: 10,
    borderWidth: 0.5,
    borderColor: '#c7c7c7',
    maxWidth: 140,
    alignItems: 'center'
  },
  imageContainer: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  image: {
    width: '100%',
    height: undefined,
    aspectRatio: 1
  },
  textContainer: {
    width: '100%',
    padding: 2
  },
  name: {
    fontFamily: 'sora',
    fontSize: 12,
    color: '#2e2e2e',
    marginBottom: 4
  },
  priceContainer: {
    marginTop: 4
  },
  price: {
    fontFamily: 'sora_sbold',
    fontSize: 13,
    color: 'black'
  },
  priceNotAvail: {
    fontFamily: 'sora_sbold',
    fontSize: 12,
    color: 'red',
    marginTop: 4
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2
  },
  discount: {
    fontFamily: 'sora_sbold',
    fontSize: 12,
    color: Colors.light.primary,
    marginLeft: 2
  },
  crossedMRP: {
    textDecorationLine: 'line-through',
    color: '#888888',
    fontSize: 11
  }
});
