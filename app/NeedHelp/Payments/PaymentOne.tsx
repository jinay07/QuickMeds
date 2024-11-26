import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Platform, Dimensions } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

// Responsive scaling based on screen size
const widthScale = SCREEN_WIDTH / 375; // Base width for iPhone 8
const heightScale = SCREEN_HEIGHT / 812; // Base height for iPhone 8
const scale = Math.min(widthScale, heightScale);

// Normalize sizes based on device screen dimensions
const normalize = (size: number) => {
  const newSize = size * scale;
  if (Platform.OS === 'ios') {
    return Math.round(newSize);
  }
  // Increased scaling for Android
  return Math.round(newSize * 1.0); // Changed from 0.9 to 1.1 for bigger sizes on Android
};

// Responsive padding/margin values
const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32)
};

const PaymentOne = ({ navigation: rootNavigation }: { navigation: any }) => {
  return (
    <SafeAreaView style={[styles.safeArea, isIOS && {marginTop: -normalize(15)}]}>
        <View style={[styles.header, !isIOS && styles.androidHeader]}>
          <TouchableOpacity 
            onPress={() => rootNavigation.goBack()}
            style={[styles.backButton, !isIOS && styles.androidBackButton]}
            hitSlop={{top: spacing.sm, bottom: spacing.sm, left: spacing.sm, right: spacing.sm}}
          >
            <MaterialIcons 
              name="keyboard-arrow-left" 
              size={!isIOS ? normalize(30) : normalize(30)} 
              color="#727A78"
              style={isIOS ? {marginLeft: -normalize(-1)} : {marginLeft: -normalize(8)}} 
            />
          </TouchableOpacity>
          <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && {marginLeft: normalize(0)}]}>Payments</Text>
        </View>
        <ScrollView 
        style={styles.container} 
        contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1}]}
        showsVerticalScrollIndicator={true} // Ensures the scrollbar is visible
        persistentScrollbar={true} // Ensures the scrollbar remains visible
        indicatorStyle="black" // Sets the scrollbar color to black for better visibility
      >
        <View style={styles.contentContainer}>
            <Text style={[styles.title, {marginTop: -normalize(7)}]}>I am facing payment related issue with my order / shipment</Text>
          <Text style={[styles.message, {marginTop: -normalize(5)}]}>
          Your order will be placed and processed, irrespective of the online payment confirmation.</Text>

          <Text style={[styles.message, {marginTop: normalize(52)}]}>
          In case of any unsuccessful payment/s, you can retry the payment or pay online later.</Text>

          <Text style={[styles.message, {marginTop: normalize(52)}]}>
          Subsequently, you can also tap on the “Pay Now” button on the homepage or go to the order details page to make a payment.
          </Text>

          <Text style={[styles.message, {marginTop: normalize(52)}]}>
          If you are facing a payment confirmation problem with your order, please note that online payment confirmations are completely dependent on the issuing bank. However, if the payable amount has been deducted from your account but shows as a transaction failed, the amount will reflect in your account/wallet within 7-10 business days.
          </Text>
          </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: '#FFFFFF',
    },
    container: {
      flex: 1,
      backgroundColor: '#F4F4F4', // Changed background color behind ScrollView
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
      paddingTop: spacing.xl + normalize(-5),
    },
    backButton: {
      paddingHorizontal: spacing.sm,
      justifyContent: 'center',
      minWidth: normalize(44),
      minHeight: normalize(44),
    },
    androidBackButton: {
      marginTop: spacing.md,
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
      marginRight: normalize(45)
    },
    contentContainer: {
      flex: 1,
      padding: 20,
      paddingTop: spacing.lg,
    },
    scrollViewContent: {
      backgroundColor: '#FFFFFF', // Ensures the ScrollView content area remains white
    },
    title: {
      fontSize: 30,
      color: '#646b70',
      marginBottom: 20,
    },
    message: {
      fontSize: 16,
      color: '#333333',
      lineHeight: normalize(22), 
      paddingLeft: normalize(15),
    },
    androidPageTitle: {
        fontSize: normalize(18),
        fontWeight: 'bold',
        color: '#646b70',
        textAlign: 'center',
        marginRight: normalize(45)
      },
  });

export default PaymentOne;