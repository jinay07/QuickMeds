import React from 'react';
import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from "../../constants/Colors";
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: Colors.light.primary,
        // Hide the tab bar for NeedHelp and its nested routes
        tabBarStyle: getTabBarStyle(route.name),
      })}
    >
      <Tabs.Screen
        name="home"
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color }) => <Ionicons name="home" size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          tabBarLabel: "Account",
          tabBarIcon: ({ color }) => <FontAwesome5 name="user-alt" size={24} color={color} />,
        }}
      />
    </Tabs>
  );
}

// Helper function to conditionally hide the tab bar
function getTabBarStyle(routeName) {
  const hiddenScreens = ['NeedHelp']; // Add all nested screens if needed
  if (hiddenScreens.includes(routeName)) {
    return { display: 'none' }; // Hide tab bar
  }
  return {};
}
