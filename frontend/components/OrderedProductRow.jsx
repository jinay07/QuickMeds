import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import { Image } from 'expo-image';
import { Colors } from '../constants/Colors';

const { width } = Dimensions.get('window');

const ProductBlockOrdered = ({ product }) => {
  // Check if product is in stock (but we won't display this differently)
  const isInStock = product.inStock !== false; // Default to true if not specified

  // Fallbacks for mrp and price to avoid undefined
  const mrpValue = typeof product.mrp === 'number' ? product.mrp : 0;
  const priceValue = typeof product.price === 'number' ? product.price : 0;

  // For in-stock items with zero price, try to display MRP instead
  const displayPrice = isInStock && priceValue === 0 ? mrpValue : priceValue;

  // Calculate discount only if MRP and price are valid and price is greater than 0
  const discountPercentage =
    mrpValue > 0 && displayPrice > 0 && displayPrice < mrpValue
      ? ((mrpValue - displayPrice) / mrpValue * 100).toFixed(0)
      : 0;

  const orderDate = product.date?.toDate
    ? product.date.toDate()
    : new Date(product.date); // Fallback if already in Date format

  const formattedDate = `${orderDate.getDate().toString().padStart(2, '0')}/${(orderDate.getMonth() + 1).toString().padStart(2, '0')}/${orderDate.getFullYear()}`;

  // Simple, direct check - if orderType is 'order', show 'Ordered on:', otherwise show 'Saved on:'
  const displayDateLabel = product.orderType === 'order' ? "Ordered on:" : "Saved on:";

  // Format status text to display "Out of Stock" in red
  const formatStatus = () => {
    if (product.outOfStock) {
      // Split the status text to isolate the base status and "Out of Stock" part
      const statusParts = product.status.split('(Out of Stock)');
      return (
        <Text style={styles.status}>
          {statusParts[0]}
          <Text style={styles.outOfStockText}>(Out of Stock)</Text>
          {statusParts[1] || ''}
        </Text>
      );
    } else {
      return <Text style={styles.status}>{product.status}</Text>;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.imageWrapper}>
        <Image source={{ uri: product.imageUrl }} style={styles.image} />
      </View>
      <View style={styles.details}>
        <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
        {product.company && <Text style={styles.companyName}>by {product.company}</Text>}
        {product.packSize && (
          <Text style={styles.packSizeText}>{product.packSize}</Text>
        )}
        {product.requiresPrescription && (
          <View style={styles.rxBadge}>
            <Text style={styles.rxBadgeText}>Prescription Required</Text>
          </View>
        )}

        <View style={styles.secondlastRow}>
          {/* Price Display */}
          <Text style={styles.price}>
            {isInStock && displayPrice === 0 ? (
              "Price unavailable"
            ) : (
              <>
                ₹{displayPrice.toLocaleString ? displayPrice.toLocaleString() : String(displayPrice)}{' '}
                {discountPercentage > 0 && (
                  <Text style={styles.crossedMRP}>
                    {mrpValue.toLocaleString ? mrpValue.toLocaleString() : String(mrpValue)}
                  </Text>
                )}
                {discountPercentage > 0 && (
                  <Text style={styles.discount}>
                    {' ▼'}{discountPercentage}%
                  </Text>
                )}
              </>
            )}
          </Text>
          <Text style={styles.quantityText}>Qty: {product.quantity}</Text>
        </View>

        <View style={styles.bottomRow}>
          <Text style={styles.timestamp}>
            {displayDateLabel} {formattedDate}
          </Text>
        </View>
        {/* Status */}
        <View style={{ marginTop: 5 }}>
          {formatStatus()}
        </View>
      </View>
    </View>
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
  crossedMRP: {
    textDecorationLine: 'line-through',
    color: '#888888',
    fontSize: 13,
    marginLeft: 5
  },
  discount: {
    fontFamily: 'sora_sbold',
    fontSize: 13,
    color: 'green'
  },
  quantityText: {
    fontSize: 13,
    color: 'black',
    fontFamily: 'sora',
    marginRight: 10
  },
  secondlastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 5
  },
  timestamp: {
    fontSize: 12,
    color: '#888',
    fontFamily: 'sora'
  },
  status: {
    fontFamily: 'sora_sbold',
    fontSize: 13,
    color: Colors.light.primary
  },
  outOfStockText: {
    color: 'red',
    fontFamily: 'sora_sbold',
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

export default ProductBlockOrdered;