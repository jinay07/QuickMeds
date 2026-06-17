import { Redirect, useRootNavigationState } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator, Image } from 'react-native';
import { useAuth } from '../contexts/AuthContext';

export default function Index() {
  const { currentUser, loading } = useAuth();
  const [isNavigationReady, setIsNavigationReady] = useState(false);
  const [minSplashTimeElapsed, setMinSplashTimeElapsed] = useState(false);
  const rootNavigationState = useRootNavigationState();
  
  useEffect(() => {
    if (rootNavigationState?.key) {
      setIsNavigationReady(true);
    }
  }, [rootNavigationState]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinSplashTimeElapsed(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);
  
  // While loading the auth state or waiting for navigation, show a custom splash screen
  if (loading || !isNavigationReady || !minSplashTimeElapsed) {
    return (
      <View style={{ flex: 1, backgroundColor: '#1D9C93', justifyContent: 'center', alignItems: 'center' }}>
        <Image 
          source={require('../assets/splash.png')} 
          style={{ width: '100%', height: '100%' }} 
          resizeMode="contain" 
        />
      </View>
    );
  }
  
  // Once loaded, redirect based on authentication state
  if (currentUser) {
    return <Redirect href="/(tabs)/home" />;
  } else {
    return <Redirect href="/auth/login" />;
  }
}
