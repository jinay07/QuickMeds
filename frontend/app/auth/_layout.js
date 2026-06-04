import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useRouter } from 'expo-router';

export default function AuthLayout() {
  const { currentUser, loading } = useAuth();
  const router = useRouter();

  // If user is already authenticated, redirect to home
  useEffect(() => {
    if (!loading && currentUser) {
      router.replace('/(tabs)/home');
    }
  }, [currentUser, loading]);

  // Return the Stack layout for auth screens
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
    </Stack>
  );
} 