// app/NeedHelp.js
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
  return Math.round(newSize * 1.0); // Adjusted scaling for Android
};

// Responsive padding/margin values
const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32),
};

// Topics for navigation
const helpTopics = [
  { name: 'How does your referral program work?', route: '/NeedHelp/Referrals/ReferralsOne' },
  { name: 'Where should I check my referral code?', route: '/NeedHelp/Referrals/ReferralsTwo' },
  { name: 'Why did I not get the referral benefit?', route: '/NeedHelp/Referrals/ReferralsThree' },
  { name: 'Is there an expiry date to my referral benefit?', route: '/NeedHelp/Referrals/ReferralsFour' },
  { name: 'How do I check my referral benefits?', route: '/NeedHelp/Referrals/ReferralsFive' },
];

export default function NeedHelp() {
  const router = useRouter();

  const renderItem = React.useCallback(({ item }: { item: any }) => (
    <React.Fragment key={item.route}>
      <TouchableOpacity
        style={styles.item}
        onPress={() => router.push(item.route)}
        activeOpacity={0.7}
      >
        <Text style={styles.itemText} numberOfLines={2}>
          {item.name}
        </Text>
        <MaterialIcons name="keyboard-arrow-right" size={normalize(24)} color="#119171" />
      </TouchableOpacity>
      <View style={styles.separator} />
    </React.Fragment>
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
          <Text style={styles.pageTitle}>Referrals</Text>
        </View>
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          bounces={true}
          overScrollMode="always"
        >
          <Text style={styles.selectTopicText}>Select an Issue</Text>
          {helpTopics.map((item) => renderItem({ item }))}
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
