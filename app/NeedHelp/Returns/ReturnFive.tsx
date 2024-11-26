import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Platform, Dimensions, FlatList } from 'react-native';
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

const ReturnFive = ({ navigation: rootNavigation }: { navigation: any }) => {
  const conditions = [
    "If the item has been opened, partially used or disfigured. Please check the package carefully at the time of delivery.",
    "If the item is a consumable item.",
    "If the item's packaging, box, or seal has been tampered with; do not accept the delivery if the package appears to be tampered with.",
    "If it is mentioned on the product detail page that the item is non-returnable.",
    "If the return window for any or all items in an order has expired.",
    "Any accessories supplied with the item(s) are missing.",
    "If the item does not have the original serial number, UPC number, or barcode affixed, which was present at the time of delivery.",
    "Any damage or defect that is not covered under the manufacturer's warranty.",
    "If the item is damaged due to visible misuse.",
    "Items related to baby care, food & nutrition, healthcare devices, and sexual wellness such as but not limited to diapers, health drinks, health supplements, glucometers, glucometer strips/lancets, health monitors, condoms, pregnancy/fertility kits, etc."
  ];

  return (
    <SafeAreaView style={[styles.safeArea, isIOS && {marginTop: -normalize(25)}]}>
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
          contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1, paddingBottom: normalize(25)}]}
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
          indicatorStyle="black"
        >
          <View style={styles.contentContainer}>
            <Text style={[styles.title, {marginTop: -normalize(7)}]}>I am unable to initiate a return request</Text>
            <Text style={[styles.message, {marginTop: -normalize(5)}]}>
              PharmEasy offers a flexible return policy for items ordered with us. Under this policy, each item purchased will have a returnable window which can vary anywhere between 0 to 7 days, post its delivery. The return window will be listed in the returns section of the order, once delivered.
            </Text>

            <Text style={[styles.message, {marginTop: normalize(52)}]}>
              The items shall not be eligible for a return under the following circumstances:
            </Text>

            <View style={[styles.listContainer, {marginLeft: normalize(25), marginRight: normalize(-20)}]}>
              <FlatList
                data={conditions}
                renderItem={({ item, index }) => (
                  <View style={styles.itemContainer}>
                    <Text style={styles.indexText}>{index + 1}.</Text>
                    <Text style={styles.itemText}>{item}</Text>
                  </View>
                )}
                keyExtractor={(item, index) => index.toString()}
                scrollEnabled={false}
                ItemSeparatorComponent={() => <View style={{height: 0}} />}
              />
            </View>

            <Text style={[styles.message, {marginTop: normalize(52)}]}>
              However, if you are unable to raise a request despite your items being eligible for returns, please reach out to us immediately.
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
    paddingLeft: normalize(15),
  },
  listContainer: {
    paddingHorizontal: normalize(15),
    marginTop: normalize(10),
  },
  itemContainer: {
    flexDirection: 'row',
    paddingVertical: 0,
  },
  indexText: {
    fontSize: 18,
    color: '#333333',
    paddingTop: 5,
    marginRight: normalize(8),
  },
  itemText: {
    flex: 1,
    fontSize: 18,
    color: '#333333',
    paddingTop: 5,
  },
  androidPageTitle: { // Added missing style definition
    fontSize: normalize(18),
    fontWeight: 'bold',
    color: '#646b70',
    textAlign: 'center',
    marginRight: normalize(45),
  },
});

export default ReturnFive;