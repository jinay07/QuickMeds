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
const normalize = (size: number) => {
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
  xl: normalize(32)
};

const helpTopics: { name: string; route: string }[] = [
  { name: "What is QuickMeds Wallet?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletOne" },
  { name: "Why has my wallet money split into 2 different categories?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletTwo" },
  { name: "What are the benefits of QuickMeds Wallet?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletThree" },
  { name: "Can I load money onto my QuickMeds Wallet from my bank account?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletFour" },
  { name: "What does it cost me to maintain / use a QuickMeds Wallet?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletFive" },
  { name: "How can I check my QuickMeds Wallet balance?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletSix" },
  { name: "Is there a minimum balance to be maintained in the QuickMeds Wallet?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletSeven" },
  { name: "Can I transfer the balance in my Quickmeds Wallet to any other QuickMeds account?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletEight" },
  { name: "Can I redeem the balance in my QuickMeds Wallet in cash or transfer it to my bank account?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletNine" },
  { name: "What happens if I return or cancel an order / shipment that I paid using the amount in my QuickMeds Wallet?", route: "/NeedHelp/QuickMedsWallet/QuickMedsWalletTen" },
];

export default function NeedHelp() {
  const router = useRouter();

  const renderItem = React.useCallback(({ item, isHeader = false }: { item: any; isHeader?: boolean }) => (
    <TouchableOpacity 
      key={isHeader ? item : item.name}
      style={[styles.item, isHeader && styles.headerItem]} 
      onPress={() => !isHeader && router.push(item.route)}
      activeOpacity={0.7}
    >
      <Text 
        style={[styles.itemText, isHeader && styles.headerItemText]}
        numberOfLines={2}
      >
        {isHeader ? item : item.name}
      </Text>
      {!isHeader && <MaterialIcons name="keyboard-arrow-right" size={normalize(24)} color="#119171" />}
    </TouchableOpacity>
  ), [router]);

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
          <Text style={styles.pageTitle}>QuickMeds Wallet</Text>
        </View>
        <ScrollView contentContainerStyle={styles.listContainer} showsVerticalScrollIndicator={false}>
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
    fontWeight: 'bold',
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
    fontWeight: 'bold',
    color: '#646b70',
    paddingVertical: spacing.sm,
    marginLeft: spacing.md,
  },
  listContainer: {
    flexGrow: 1,
    paddingBottom: isIOS ? spacing.lg : spacing.xl,
  },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: isIOS ? spacing.md + normalize(4) : spacing.md + normalize(5),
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
  extraSpace: {
    height: isIOS ? spacing.sm : spacing.md,
  },
  androidExtraSpace: {
    height: spacing.md,
  },
  headerItemText: {
    fontSize: normalize(18),
    fontWeight: 'bold',
    color: '#119171',
  },
  headerItem: {
    backgroundColor: '#f0f0f0', // Example background color
    paddingVertical: spacing.md, // Example padding
  },
});