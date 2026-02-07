import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, StatusBar, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useNavigation } from 'expo-router';
import BackButton from '@/components/BackButton';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

// Responsive scaling based on screen size
const widthScale = SCREEN_WIDTH / 375;
const heightScale = SCREEN_HEIGHT / 812;
const scale = Math.min(widthScale, heightScale);

// Normalize sizes based on device screen dimensions
const normalize = (size: number) => {
  const newSize = size * scale;
  if (Platform.OS === 'ios') {
    return Math.round(newSize);
  }
  return Math.round(newSize * 1.0);
};

// Responsive padding/margin values
const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32)
};

const LegalContainer = () => {
  const router = useRouter();
  const navigation = useNavigation();

  React.useEffect(() => {
    navigation.setOptions({
      headerTitle: 'Legal',
      headerTitleAlign: 'center',
      headerShown: true,
      headerTransparent: false,
      headerBlurEffect: 'none',
      headerStyle: {
        backgroundColor: '#ffffff',
        ...(Platform.OS === 'ios' && {
          shadowColor: 'transparent',
          shadowOpacity: 0,
          elevation: 0,
        }),
      },
      headerTitleStyle: {
        color: '#1D9C93',
        fontWeight: '600',
        fontSize: 18,
      },
      headerLeft: () => <BackButton customStyle={styles.headerBackButton} />,
      headerLeftContainerStyle: {
        paddingLeft: 15,
      },
      headerRightContainerStyle: {
        paddingRight: 15,
      },
    });
  }, [navigation]);

  return (
    <SafeAreaView style={[styles.safeArea, Platform.OS === 'android' && { paddingTop: normalize(20) }]}>
      <View style={styles.mainContainer}>


        <View style={styles.listContainer}>
          {/* Terms & Conditions */}
          <TouchableOpacity style={styles.listItem} onPress={() => alert('Terms & Conditions')} activeOpacity={0.7}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <MaterialCommunityIcons name="file-document-outline" size={24} color="#2fd0a4" />
              <Text style={styles.listText}>Terms & Conditions</Text>
            </View>
            <MaterialIcons name="keyboard-arrow-right" size={24} color="#646b70" style={{ marginLeft: -7 }} />
          </TouchableOpacity>
          <View style={styles.separator} />

          {/* Privacy Policy */}
          <TouchableOpacity style={styles.listItem} onPress={() => alert('Privacy Policy')} activeOpacity={0.7}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <MaterialCommunityIcons name="lock-outline" size={24} color="#2fd0a4" />
              <Text style={styles.listText}>Privacy Policy</Text>
            </View>
            <MaterialIcons name="keyboard-arrow-right" size={24} color="#646b70" style={{ marginLeft: -7 }} />
          </TouchableOpacity>
          <View style={styles.separator} />

          {/* Customer Support Policy */}
          <TouchableOpacity style={styles.listItem} onPress={() => alert('Customer Support Policy')} activeOpacity={0.7}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <MaterialCommunityIcons name="account-outline" size={24} color="#2fd0a4" />
              <Text style={styles.listText}>Customer Support Policy</Text>
            </View>
            <MaterialIcons name="keyboard-arrow-right" size={24} color="#646b70" style={{ marginLeft: -7 }} />
          </TouchableOpacity>
          <View style={styles.separator} />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#eee'
  },
  mainContainer: {
    flex: 1,
    backgroundColor: '#eee', // Background color matching the UI in the image
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 11,
    backgroundColor: '#fff'
  },
  androidHeaderContainer: {
    paddingTop: normalize(25),
    marginTop: normalize(10)
  },
  headerBackButton: {
    marginLeft: 0,
    paddingHorizontal: 0,
  },
  placeholder: {
    width: 35
  },
  listContainer: {
    paddingHorizontal: 12,
    marginTop: Platform.OS === 'android' ? -10 : -30
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 0
  },
  listText: {
    fontSize: normalize(16),
    color: '#333',
    fontWeight: Platform.OS === 'android' ? '400' : '500',
    flex: 1,
    marginLeft: 10,
    fontFamily: 'sora'
  },
  separator: {
    height: 1,
    backgroundColor: '#eaeaea',
    marginLeft: 15,
    marginRight: 15
  }
});

export default LegalContainer;
