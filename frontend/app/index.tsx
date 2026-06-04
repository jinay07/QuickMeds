import { Redirect, useRootNavigationState } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useAuth } from '../contexts/AuthContext';

export default function Index() {
  const { currentUser, loading } = useAuth();
  const [isNavigationReady, setIsNavigationReady] = useState(false);
  const rootNavigationState = useRootNavigationState();
  
  useEffect(() => {
    if (rootNavigationState?.key) {
      setIsNavigationReady(true);
    }
  }, [rootNavigationState]);
  
  // While loading the auth state or waiting for navigation, show a spinner
  if (loading || !isNavigationReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#2fd0a4" />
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
