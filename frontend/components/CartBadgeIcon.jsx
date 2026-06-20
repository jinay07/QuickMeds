import React, { useState, useEffect } from 'react';
import { Image, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from '../contexts/AuthContext';

const CartBadgeIcon = ({ colors, imgWidth, imgHeight, disablePress = false }) => {
  const router = useRouter();
  const [cartCount, setCartCount] = useState(0);
  const { currentUser } = useAuth();

  useEffect(() => {
    let unsubscribe = () => { };

    // Only set up listener if user is logged in
    if (currentUser) {
      const cartCollection = collection(db, "customers", currentUser.uid, "cart");

      // Set up listener and store the unsubscribe function
      unsubscribe = onSnapshot(cartCollection, (querySnapshot) => {
        setCartCount(querySnapshot.size);
      }, (error) => {
        console.error("Error listening to cart:", error);
        setCartCount(0);
      });
    } else {
      // Reset cart count if no user
      setCartCount(0);
    }

    // Clean up the listener when component unmounts or user changes
    return () => unsubscribe();
  }, [currentUser]); // Re-run effect when currentUser changes

  const handlePress = () => {
    try {
      // Add a small delay to prevent navigation conflicts
      setTimeout(() => {
        router.push('/cart');
      }, 10);
    } catch (error) {
      console.error("Navigation error:", error);
      // Try alternative navigation method
      setTimeout(() => {
        try {
          router.replace('/cart');
        } catch (secondError) {
          console.error("Second navigation attempt failed:", secondError);
          // Last resort option
          router.back();
          setTimeout(() => {
            router.push('/cart');
          }, 100);
        }
      }, 100);
    }
  };

  const Container = disablePress ? View : TouchableOpacity;

  return (
    <Container
      {...(!disablePress ? { onPress: handlePress } : {})}
      style={styles.container}
    >
      <Image
        style={{
          width: imgWidth,
          height: imgHeight,
          tintColor: colors
        }}
        source={require('../assets/images/cart.png')}
      />

      {cartCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{cartCount}</Text>
        </View>
      )}
    </Container>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    width: 50,
    height: 50
  },
  badge: {
    position: 'absolute',
    right: 7,
    top: 8,
    backgroundColor: 'red',
    borderRadius: 6,
    width: 13,
    height: 13,
    justifyContent: 'center',
    alignItems: 'center'
  },
  badgeText: {
    color: 'white',
    fontSize: 8,
    fontWeight: 'bold'
  }
});

export default CartBadgeIcon;
