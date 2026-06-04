import { Tabs } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useEffect, useCallback, useState } from 'react';
import { useRouter, useFocusEffect, usePathname } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Colors } from "../../constants/Colors";
import { BackHandler, Platform } from 'react-native';

export default function TabLayout() {
  const { currentUser, loading } = useAuth();
  const router = useRouter();
  // Use usePathname hook directly which is more reliable than router.pathname
  const pathname = usePathname();
  const [currentTab, setCurrentTab] = useState(null);

  // If user is not authenticated, redirect to login
  useEffect(() => {
    if (!loading && !currentUser) {
      router.replace('/auth/login');
    }
  }, [currentUser, loading]);

  // Track the current tab whenever the pathname changes
  useEffect(() => {
    if (pathname) {
      if (pathname.includes('home')) {
        setCurrentTab('home');
      } else if (pathname.includes('account')) {
        setCurrentTab('account');
      }
    }
  }, [pathname]);

  // Handle hardware back button on Android
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'android') {
        const onBackPress = () => {
          // Stay on the tabs screen when hardware back button is pressed
          return true;
        };

        const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
        return () => subscription?.remove();
      }
    }, [])
  );

  // Safe tab press handler that doesn't rely on pathname
  const handleTabPress = (targetTab) => (e) => {
    if (currentTab === targetTab) {
      e.preventDefault();
      // Using setTimeout to ensure the event is completed before navigation
      setTimeout(() => {
        // Navigate to the tab's base route
        try {
          router.replace(`/(tabs)/${targetTab}`);
        } catch (error) {
          console.error(`Error navigating to ${targetTab}:`, error);
        }
      }, 0);
    }
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.light.primary,
        tabBarInactiveTintColor: 'gray',
        tabBarStyle: {
          height: Platform.OS === 'android' ? 85 : 80,
          paddingBottom: Platform.OS === 'android' ? 25 : 10,
          paddingTop: Platform.OS === 'android' ? 3 : 5
        },
        // Reset the navigation state when switching tabs
        unmountOnBlur: true
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarLabel: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={Platform.OS === 'ios' ? 28 : size} color={color} />
          )
        }}
        listeners={{
          tabPress: handleTabPress('home')
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarLabel: "Account",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account" size={Platform.OS === 'ios' ? 28 : size} color={color} />
          )
        }}
        listeners={{
          tabPress: handleTabPress('account')
        }}
      />
    </Tabs>
  );
} 