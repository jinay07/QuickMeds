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

const ReturnTwo = ({ navigation: rootNavigation }: { navigation: any }) => {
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
        <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && {marginLeft: normalize(0)}]}>Returns</Text>
      </View>
      <ScrollView 
        style={styles.container} 
        contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1, paddingBottom: normalize(25)}]}
        showsVerticalScrollIndicator={true} // Ensures the scrollbar is visible
        persistentScrollbar={true} // Ensures the scrollbar remains visible
        indicatorStyle="black" // Sets the scrollbar color to black for better visibility
      >
        <View style={styles.contentContainer}>
          <Text style={[styles.title, {marginTop: -normalize(7)}]}>How do I return my order / shipment?</Text>
          <Text style={[styles.message, {marginTop: -normalize(5)}]}>
                You can raise a request to return any items with these simple steps:
          </Text>
          
          <Text style={[styles.message, {marginTop: normalize(52)}]}>
                Click on the Account icon
          </Text>

          <Text style={[styles.message, {marginTop: normalize(15)}]}>
                Go to Orders
          </Text>

          <Text style={[styles.message, {marginTop: normalize(15)}]}>
                Select the order
          </Text>

          <Text style={[styles.message, {marginTop: normalize(15)}]}>
                Click on "View details" of the shipment from which you want to return the product and click on 'RETURN'.
          </Text>

          <Text style={[styles.message, {marginTop: normalize(15)}]}>
                Check to see if the product/s that you wish to return are returnable and have a valid return-by date.
          </Text>

          <Text style={[styles.message, {marginTop: normalize(15)}]}>
                Select the item with quantity and reason for return.
          </Text>

          <Text style={[styles.message, {marginTop: normalize(15)}]}>
                 We will pick up the returnable items within 1 - 7 days from the date of request. Please keep the return package ready in its original packaging. You are also requested to keep a copy of the invoice/ bill from the partner licensed retail pharmacy handy for verification.
          </Text>

          <Text style={[styles.message, {marginTop: normalize(52)}]}>
                Special Note -
          </Text>

          <Text style={[styles.message, {marginTop: normalize(52)}]}>
                 Items marked as "Non-Returnable" on the product detail page or items whose return window has expired cannot be returned. If such an item is indeed returned along with another returnable item, PharmEasy will disallow a refund or return of the "Non-Returnable" product to you when our partner licensed retail pharmacy verifies the returned item(s).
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
      fontSize: 18,
      color: '#333333',
      lineHeight: normalize(22), 
      paddingLeft: normalize(15),
    },
    androidPageTitle: { // Added missing style definition
        fontSize: normalize(18),
        fontWeight: 'bold',
        color: '#646b70',
        textAlign: 'center',
        marginRight: normalize(45),
      },
  });

export default ReturnTwo;