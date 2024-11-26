import React from 'react'
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar, } from 'react-native';

//outfit font

export default function App() {

  let [fontsLoaded] = useFonts({
    'sora': require('../assets/fonts/sora.ttf'),
    'sora_sbold': require('../assets/fonts/sora_semibold.ttf'),
    'sora_light': require('../assets/fonts/sora_light.ttf'),
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <>
      <StatusBar
        barStyle="dark-content"
        backgroundColor= 'white'
      />
      <Stack screenOptions={{
        headerShown: false,
      }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>

  );
}