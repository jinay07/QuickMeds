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
const normalize = (size: number) => { // Added type annotation for size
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

const ReturnOne = ({ navigation: rootNavigation }: { navigation: any }) => { // Added type annotation for rootNavigation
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
          <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && {marginLeft: normalize(0)}]}>Returns</Text>
        </View>
        <ScrollView 
          style={styles.container} 
          contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1, paddingBottom: normalize(35)}]}
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
          indicatorStyle="black"
        >
          <View style={styles.contentContainer}>
            <Text style={[styles.title, {marginTop: -normalize(7)}]}>When will I get my refund?</Text>
            <Text style={[styles.message, {marginTop: -normalize(5)}]}>
            Once the refund has been initiated, the refund amount is expected to reflect as per the payment method:</Text>
            
            <View style={[styles.message, {marginTop: normalize(52), marginLeft: normalize(15)}]}>
              <FlatList
                data={[
                  'QuickMeds Wallet / Cash on Delivery - Refund will be credited in PharmEasy Wallet (Within 24 hours)',
                  'Online Payment via Credit / Debit Cards - Refund will be credited to the source (3 - 5 business days)',
                  'Bank Transfer / Net banking - Refund will be in the updated Bank account (7 - 10 business days)', 
                  'UPI - Refund will be in Net Banking account (5 - 7 business days)',
                  'PhonePe & other E-wallets - Refund will be in PhonePe & E-wallets (3 -  business days)',
                  'NEFT (Bank Refund) - Refund will be credited to your Bank Account (5 - 7 business days)'
                ]}
                renderItem={({item}) => (
                  <View style={{flexDirection: 'row', marginLeft: normalize(10)}}>
                    <Text style={{fontSize: normalize(30), color: '#333333', marginRight: normalize(12), marginTop: normalize(-9)}}>{'\u2022'}</Text>
                    <Text style={{flex: 1, fontSize: normalize(18), color: '#333333'}}>{item}</Text>
                  </View>
                )}
                scrollEnabled={false}
              />
            </View>

            <Text style={[styles.message, {marginTop: normalize(52), marginLeft: normalize(5)}]}>
            Points to Note:
            </Text>

            <Text style={[styles.message, {marginTop: normalize(52), marginLeft: normalize(5)}]}>
            Incase of cancellation, refund will be initiated only when all the shipments are either delivered or canceled
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Refunds timelines depend on Bank turnaround times and RBI guidelines. Also, Delivery and Convenience charges will not be refunded.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            You can set refund preferences in your App or on the website based on the Mode of Payment that you select for your orders:
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            To set this up in the App, update the App to the most recent version. Click on the Account Icon below. Click on "Set Refund Preferences". Select the mode of refund that you prefer.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            To set this up on the website, click on the Account Icon with your name and select "My Profile". In the menu on the left, go to "Profile Settings" and click on Manage Refunds. Select the mode of refund that you prefer.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            If payments are received from the PharmEasy wallet and another source, any refunds will be credited to the PharmEasy Wallet first and then to the 2nd source as mentioned above.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            You can set refund preferences in your App or on the website based on the Mode of Payment that you select for your orders:
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Please note that any refund will be initiated only for the specific number of items/products that you chose in the returns request placed with us.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            We will not process a refund for any products which were not delivered/purchased via PharmEasy Platform ("Non-PharmEasy Products"), additional units or other items/products returned.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Any additional units or items/products received, during the course of the returns process, will not be returned to you either. We will not be held responsible for the refund of such additional and Non-PharmEasy Products.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            PharmEasy reserves the right not to process refunds in the following situations, if you:
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Return a product that exceeds the return time limit.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Return Non-PharmEasy/ additional Products or Items.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Return items that belong in the NON-Returnable category.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(5)}]}>
            Return any items/products without initiating a return in the appropriate order in the App or Website.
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
  androidPageTitle: { // Added missing style definition
    fontSize: normalize(18),
    fontWeight: 'bold',
    color: '#646b70',
    textAlign: 'center',
    marginRight: normalize(45),
  },
});


export default ReturnOne;