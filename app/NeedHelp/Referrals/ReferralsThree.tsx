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

const ReferralsThree = ({ navigation: rootNavigation }: { navigation: any }) => {                                
  const conditions = [
    "The referred member did not apply your referral code while placing the order",
    "The user clicked on your link but did not create an account or complete their first purchase",
    "The referred member placed an eligible order, but the order was not fulfilled",
    "The person who used the code has already placed an order on QuickMeds",
    "Your referral benefit has expired",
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
          <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && {marginLeft: normalize(0)}]}>Referrals</Text>
        </View>
        
        <ScrollView 
          style={styles.container} 
          contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1, paddingBottom: normalize(25)}]}
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
          indicatorStyle="black"
        >
          <View style={styles.contentContainer}>
            <Text style={[styles.title, {marginTop: -normalize(7)}]}>Why did I not get the referral benefit?</Text>
            <Text style={[styles.message, {marginTop: -normalize(5)}]}>
            If you are not notified about your referral benefit, it is likely that one or more of the following things happened:
            </Text>

            <View style={[styles.listContainer, {marginRight: normalize(-20), marginTop: normalize(52)}]}>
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
                ItemSeparatorComponent={() => <View style={{height: 15}} />}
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
  androidPageTitle: {
    fontSize: normalize(18),
    fontWeight: 'bold',
    color: '#646b70',
    textAlign: 'center',
    marginRight: normalize(45)
  },
});

export default ReferralsThree;