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

const QuickMedsWalletOne = ({ navigation: rootNavigation }: { navigation: any }) => {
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
          <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && {marginLeft: normalize(0)}]}>QuickMeds Wallet</Text>
        </View>
        <ScrollView 
          style={styles.container} 
          contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1, paddingBottom: normalize(35)}]}
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
          indicatorStyle="black"
        >
          <View style={styles.contentContainer}>
            <Text style={[styles.title, {marginTop: -normalize(7)}]}>What is QuickMeds Wallet?</Text>
            <Text style={[styles.message, {marginTop: -normalize(5)}]}>
            QuickMeds Wallet is a virtual closed wallet to store PharmEasy Cash.  It can be redeemed/adjusted against any products or services purchased through QuickMeds   and is not transferable. The QuickMeds Wallet can be used for the limited purpose of purchase of goods and services from QuickMeds and not from any other entity. The QuickMeds Wallet does not permit cash withdrawal.
            </Text>
            
            <View style={[styles.message, {marginTop: normalize(52), marginLeft: normalize(15)}]}>
              <FlatList
                data={[
                  'Cashback Amount has the balance that is received against the cashback offers  and Special Rewards given to you by PharmEasy. This amount shall have an expiration date and only 5% of the order value shall be utilized from this amount for the payment of medicine order and 50% of the order value for lab tests.',
                  'Refund Cash will include the amount received against the refund of your cancelled order or returned products. This amount will not have any expiry date and it can be fully utilized  to make payment.',
                ]}
                renderItem={({item}) => (
                  <View style={{flexDirection: 'row', marginLeft: normalize(10), marginBottom: normalize(15)}}>
                    <Text style={{fontSize: normalize(30), color: '#333333', marginRight: normalize(12), marginTop: normalize(-9)}}>{'\u2022'}</Text>
                    <Text style={{flex: 1, fontSize: normalize(18), color: '#333333'}}>
                      {item.split(' ').map((word, index) => {
                        if (index < 2) {
                          return <Text key={index} style={{fontWeight: 'bold'}}>{word} </Text>
                        }
                        return word + ' '
                      })}
                    </Text>
                  </View>
                )}
                scrollEnabled={false}
              />
            </View>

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


export default QuickMedsWalletOne;