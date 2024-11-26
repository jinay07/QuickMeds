import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, FlatList, Platform, Dimensions, ScrollView } from 'react-native';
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

const PromotionsFive = ({ navigation: rootNavigation }: { navigation: any }) => {
  return (
    <SafeAreaView style={[styles.safeArea, isIOS && {marginTop: -normalize(15)}]}>
      <View style={styles.container}>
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
          <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && {marginLeft: normalize(0)}]}>Promotions</Text>
        </View>
        <ScrollView 
          style={styles.container} 
          contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1, paddingBottom: normalize(35)}]}
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
          indicatorStyle="black"
        >
          <View style={styles.contentContainer}>
            <Text style={[styles.title, {marginTop: -normalize(7)}]}>How is cashback calculated?</Text>
            <Text style={[styles.message, {marginTop: -normalize(5), marginLeft: normalize(5)}]}>
            Cashback is calculated on the final payable amount. (MRP - Product level discount - Promotional discount).</Text>
            
            <Text style={[styles.message, {marginTop: normalize(52), marginLeft: normalize(5)}]}>
            For Example:
            </Text>
            
            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            M.R.P. of item / product ordered - Rs. 100
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            QuickMeds Savings @15% - Rs. 15
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Discounted MRP - Rs. 85
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Coupon code applied (XXXXX) - @5% 
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Coupon benefit - Rs. 4.25 (5% of Rs. 85)
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Final payable value - Rs. 80.75
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Eligible for Cashback - @5%
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Cashback - Rs. 4.03 (5% of Rs. 80.75)
            </Text>

          </View>
        </ScrollView>
      </View>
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
    paddingLeft: normalize(5),
  },
  androidPageTitle: {
    fontSize: normalize(18),
    fontWeight: 'bold',
    color: '#646b70',
    textAlign: 'center',
    marginRight: normalize(45)
  },
});


export default PromotionsFive;