// app/NeedHelp/GeneralEnquiries/GeneralEnquiriesEigth.tsx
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

const GeneralEnquiriesEight = ({ navigation: rootNavigation }: { navigation: any }) => {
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
        <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && {marginLeft: normalize(0)}]}>General Enquiries</Text>
      </View>
      <ScrollView 
        style={styles.container} 
        contentContainerStyle={[styles.scrollViewContent, {flexGrow: 1}]}
        showsVerticalScrollIndicator={true} // Ensures the scrollbar is visible
        persistentScrollbar={true} // Ensures the scrollbar remains visible
        indicatorStyle="black" // Sets the scrollbar color to black for better visibility
      >
        <View style={styles.contentContainer}>
          <Text style={[styles.title, {marginTop: -normalize(7)}]}>Can I get medicines delivered in emergency situations?</Text>
          <Text style={[styles.message, {marginTop: -normalize(5)}]}>
          QuickMeds tries to deliver medicines at the earliest possible. The delivery timelines are visible at the time of order placement subject to medicine availability and the delivery pin-code. Please note that the estimated date of delivery for courier orders will vary based on the delivery location and cannot be expedited to be delivered the same day.
          </Text>

          <Text style={[styles.message, {marginTop: normalize(52)}]}>
          Note:- Priority delivery option is available on select pincodes at a minimal charge. This option is available at the time of order placement.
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
    androidPageTitle: { // Added this style definition
      fontSize: normalize(18),
      fontWeight: 'bold',
      color: '#646b70',
      textAlign: 'center',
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
});

export default GeneralEnquiriesEight;