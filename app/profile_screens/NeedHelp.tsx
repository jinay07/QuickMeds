import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Dimensions, Platform, SafeAreaView } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';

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
  return Math.round(newSize * 1.0); // Increased scaling for Android
};

// Responsive padding/margin values
const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32),
};

export default function NeedHelp() {
  const router = useRouter();

  type HelpRoute = 
  | "/NeedHelp/MedicineAndHealthcareOrders"
  | "/NeedHelp/Delivery"
  | "/NeedHelp/Returns"
  | "/NeedHelp/Payments"
  | "/NeedHelp/Promotions"
  | "/NeedHelp/GeneralEnquiries"
  | "/NeedHelp/QuickMedsWallet"
  | "/NeedHelp/Referrals";

const helpTopics: { name: string; route: HelpRoute }[] = [ // Updated route type to HelpRoute
  { name: 'Medicine & Healthcare Orders', route: '/NeedHelp/MedicineAndHealthcareOrders' },
  { name: 'Delivery', route: '/NeedHelp/Delivery' },
  { name: 'Returns', route: '/NeedHelp/Returns' },
  { name: 'Payments', route: '/NeedHelp/Payments' },
  { name: 'Promotions', route: '/NeedHelp/Promotions' },
  { name: 'General Enquiries', route: '/NeedHelp/GeneralEnquiries' },
  { name: 'QuickMeds Wallet', route: '/NeedHelp/QuickMedsWallet' },
  { name: 'Referrals', route: '/NeedHelp/Referrals' },
];

  const renderItem = (router: any, { item }: { item: { name: string; route: string } }) => ( // Added router as a parameter
    <TouchableOpacity
      key={item.route}
      style={styles.item}
      onPress={() => router.push(item.route)} // Use item.route directly
      activeOpacity={0.7}
    >
      <Text style={styles.itemText} numberOfLines={1}>
        {item.name}
      </Text>
      <MaterialIcons name="keyboard-arrow-right" size={normalize(24)} color="#119171" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.safeArea, isIOS && { marginTop: -normalize(15) }]}>
      <View style={styles.container}>
        <View style={[styles.header, !isIOS && styles.androidHeader]}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backButton, !isIOS && styles.androidBackButton]}
            hitSlop={{ top: spacing.sm, bottom: spacing.sm, left: spacing.sm, right: spacing.sm }}
          >
            <MaterialIcons
              name="keyboard-arrow-left"
              size={!isIOS ? normalize(30) : normalize(30)}
              color="#646b70"
              style={isIOS ? { marginLeft: -normalize(-1) } : { marginLeft: -normalize(8) }}
            />
          </TouchableOpacity>
          <Text style={[styles.pageTitle, !isIOS && styles.androidPageTitle, isIOS && { marginLeft: normalize(0) }]}>
            Need Help
          </Text>
        </View>
        <ScrollView
          contentContainerStyle={[styles.listContainer, isIOS && { marginTop: -normalize(8) }]}
          showsVerticalScrollIndicator={false}
          bounces={true}
          overScrollMode="always"
        >
          <View style={{ height: isIOS ? spacing.sm : spacing.md }} />
          <Text style={[styles.selectTopicText, isIOS && { marginLeft: normalize(25) }]}>Select a Topic</Text>
          <View style={isIOS ? { height: spacing.sm } : { height: 0 }} />
          {helpTopics.map((item) => (
            <React.Fragment key={item.route}>
              {renderItem(router, { item })} // Pass router to renderItem
              <View style={styles.separator} />
            </React.Fragment>
          ))}
          <View style={[styles.extraSpace, !isIOS && styles.androidExtraSpace]} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
    marginLeft: Platform.select({
      ios: -normalize(5),
      android: 0,
    }),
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
    minHeight: normalize(50),
    paddingLeft: spacing.sm,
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
      android: 'bold',
    }),
    color: '#646b70',
    textAlign: 'center',
    marginRight: normalize(45),
  },
  androidPageTitle: {
    textAlign: 'left',
    marginLeft: normalize(-5),
    marginTop: spacing.md + normalize(-1),
    fontSize: normalize(18),
  },
  selectTopicText: {
    fontSize: normalize(18),
    fontWeight: Platform.select({
      ios: '600',
      android: 'bold',
    }),
    color: '#646b70',
    paddingVertical: isIOS ? spacing.sm : spacing.xs,
    marginLeft: Platform.select({
      ios: normalize(25),
      android: normalize(17),
    }),
  },
  listContainer: {
    flexGrow: 1,
    paddingBottom: isIOS ? spacing.lg : spacing.xl,
  },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: normalize(15),
    paddingHorizontal: spacing.md,
    backgroundColor: '#fff',
    minHeight: normalize(55),
    marginHorizontal: Platform.select({
      ios: normalize(10),
      android: normalize(0),
    }),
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
  extraSpace: {
    height: isIOS ? normalize(20) : normalize(20),
  },
  androidExtraSpace: {
    height: normalize(40),
  },
});