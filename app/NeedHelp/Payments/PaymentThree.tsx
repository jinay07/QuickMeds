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

const PaymentThree = ({ navigation: rootNavigation }: { navigation: any }) => {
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
          <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && {marginLeft: normalize(0)}]}>Payments</Text>
        </View>
        <ScrollView 
          style={styles.container} 
          contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1, paddingBottom: normalize(35)}]}
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
          indicatorStyle="black"
        >
          <View style={styles.contentContainer}>
            <Text style={[styles.title, {marginTop: -normalize(7)}]}>I did not receive cashback for my order</Text>
            <Text style={[styles.message, {marginTop: -normalize(5)}]}>
            Please read the T&C of the offer carefully for the eligibility of cashback. Cashback may depend on the following factors:</Text>
            
            <View style={[styles.message, {marginTop: normalize(15), marginLeft: normalize(15)}]}>
              <FlatList
                data={[
                  'Date of purchase',
                  'Total order / transaction value',
                  'Mode of payment', 
                  'First time order',
                  'Maximum cashback per transaction/card/user',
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
            Please visit the Active Offers page in the PharmEasy App or website & read the Terms & Conditions of the offer that you made a payment through carefully. Often, the T&Cs will have more information on when to expect the cashback, if you are eligible to receive it.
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
    marginRight: normalize(45),
  },
});


export default PaymentThree;