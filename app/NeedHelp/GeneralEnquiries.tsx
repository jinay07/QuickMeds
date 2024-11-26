import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Dimensions, Platform, SafeAreaView } from 'react-native';
import { useRouter } from 'expo-router';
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
  return Math.round(newSize * 1.0); // Adjusted scaling for Android
};

// Responsive padding/margin values
const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32)
};

// Topics for navigation
const helpTopics: { name: string; route: string }[] = [
  { name: "Is QuickMeds a pharmacy?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesOne" },
  { name: "Why did I not receive my OTP on SMS?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesTwo" },
  { name: "How do I stop receiving promotional communications?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesThree" },
  { name: "I am facing issues while trying to order.", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesFour" },
  { name: "How can I change the phone number linked to my account?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesFive" },
  { name: "How can I change the email address linked to my account?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesSix" },
  { name: "Can I get a different dosage other than what is mentioned in the prescription?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesSeven" },
  { name: "Can I get medicines delivered in emergency situations?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesEight" },
  { name: "What is a valid prescription?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesNine" },
  { name: "Can I buy a substitute medicine on my prescription?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesTen" },
  { name: "Which medicines are not deliverable through your platform?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesEleven" },
  { name: "What is your standard delivery time?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesTwelve" },
  { name: "What is QuickMeds?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesThirteen" },
  { name: "Are there any delivery charges for Medicine & Healthcare Orders?", route: "/NeedHelp/GeneralEnquiries/GeneralEnquiriesFourteen" },
];

export default function NeedHelp() {
  const router = useRouter();

  const renderItem = React.useCallback(({ item }: { item: any }) => (
    <TouchableOpacity
      key={item.route}
      style={styles.item}
      onPress={() => router.push(item.route)}
      activeOpacity={0.7}
    >
      <Text style={styles.itemText} numberOfLines={2}>
        {item.name}
      </Text>
      <MaterialIcons name="keyboard-arrow-right" size={normalize(24)} color="#119171" />
    </TouchableOpacity>
  ), []);

  return (
    <SafeAreaView style={[styles.safeArea, isIOS && { marginTop: -normalize(15) }]}>
      <View style={styles.container}>
        <View style={[styles.header, !isIOS && styles.androidHeader]}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={{ top: spacing.sm, bottom: spacing.sm, left: spacing.sm, right: spacing.sm }}
          >
            <MaterialIcons name="keyboard-arrow-left" size={normalize(30)} color="#646b70" />
          </TouchableOpacity>
          <Text style={styles.pageTitle}>General Enquiries</Text>
        </View>
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          bounces={true}
          overScrollMode="always"
        >
          <Text style={styles.selectTopicText}>Select an Issue</Text>
          {helpTopics.map((item) => (
            <React.Fragment key={item.route}>
              {renderItem({ item })}
              <View style={styles.separator} />
            </React.Fragment>
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingTop: isIOS ? spacing.sm : spacing.xl,
    backgroundColor: '#fff',
  },
  androidHeader: {
    paddingTop: spacing.xl, // Example style
    backgroundColor: '#f0f0f0', // Example style
  },
  backButton: {
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    minWidth: normalize(44),
    minHeight: normalize(44),
  },
  pageTitle: {
    flex: 1,
    fontSize: normalize(18),
    fontWeight: 'bold',
    color: '#646b70',
    textAlign: 'center',
    marginRight: normalize(45),
  },
  listContainer: {
    flexGrow: 1,
    paddingBottom: spacing.lg,
  },
  selectTopicText: {
    fontSize: normalize(18),
    fontWeight: 'bold',
    color: '#646b70',
    paddingVertical: spacing.sm,
    marginLeft: spacing.md,
  },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: '#fff',
  },
  itemText: {
    fontSize: normalize(16),
    color: '#646b70',
    flex: 1,
    paddingRight: spacing.sm,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
    borderBottomWidth: 1,
    width: '100%',
  },
});
