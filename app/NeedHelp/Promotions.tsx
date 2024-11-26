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
  return Math.round(newSize * 1.0); // Adjust scaling for Android
};

// Responsive padding/margin values
const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32),
};

// Help topics
type HelpRoute = 
  | "/NeedHelp/Promotions/PromotionsOne"
  | "/NeedHelp/Promotions/PromotionsTwo"
  | "/NeedHelp/Promotions/PromotionsThree"
  | "/NeedHelp/Promotions/PromotionsFour"
  | "/NeedHelp/Promotions/PromotionsFive";

const helpTopics: { name: string; route: HelpRoute }[] = [ // Updated route type to HelpRoute
  { name: "How do I check for any ongoing offers?", route: "/NeedHelp/Promotions/PromotionsOne" },
  { name: "How do I apply a coupon code on my order?", route: "/NeedHelp/Promotions/PromotionsTwo" },
  { name: "How is the discount calculated?", route: "/NeedHelp/Promotions/PromotionsThree" },
  { name: "What is the validity of the cashback credited after the delivery of the 1st medicine order?", route: "/NeedHelp/Promotions/PromotionsFour" },
  { name: "How is cashback calculated?", route: "/NeedHelp/Promotions/PromotionsFive" },
];

export default function HelpScreen() {
  const router = useRouter();

  const renderItem = (item: { name: string; route: HelpRoute }) => ( // Added type annotation for item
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
  );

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
          <Text style={styles.pageTitle}>Promotions</Text>
        </View>
        <ScrollView contentContainerStyle={styles.listContainer} showsVerticalScrollIndicator={false}>
          <Text style={styles.selectTopicText}>Select an Issue</Text>
          {helpTopics.map((item) => (
            <React.Fragment key={item.route}>
              {renderItem(item)}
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
