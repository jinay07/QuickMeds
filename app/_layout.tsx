import React, { useEffect, useState, ReactNode, Component } from 'react';
import { StatusBar as RNStatusBar, View, Text, TouchableOpacity, LogBox } from 'react-native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import * as Location from 'expo-location';
import { doc, updateDoc, GeoPoint } from 'firebase/firestore';
import { db } from '../config/FirebaseConfig';

// Prevent the splash screen from auto-hiding
SplashScreen.preventAutoHideAsync().catch(() => { });

// Ignore specific non-critical warnings
LogBox.ignoreLogs([
  "Warning: ...",  // Add specific warnings to ignore here
  "EventEmitter.removeListener",
  "Cannot read property 'startsWith' of undefined",
  "TypeError: Cannot read property 'startsWith' of undefined",
  // Below are common errors with navigation that should not crash the app
  "Failed to register as enabled OpenSSLEngine",
  "Sending 'onAnimatedValueUpdate' with no listeners registered",
  // Ignore layout warnings for routes that exist but are nested
  "[Layout children]: No route named",
  // Ignore expo-image deprecation warnings
  "Prop \"resizeMode\" is deprecated"
]);

// Custom error boundary component
interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class CustomErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      error
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Error in component:', error, errorInfo);
  }

  resetError = (): void => {
    this.setState({
      hasError: false,
      error: null
    });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10 }}>Something went wrong!</Text>
          <Text style={{ marginBottom: 20, textAlign: 'center' }}>
            {this.state.error?.message || 'An unexpected error occurred'}
          </Text>
          <TouchableOpacity
            onPress={this.resetError}
            style={{
              backgroundColor: '#119171',
              paddingVertical: 12,
              paddingHorizontal: 24,
              borderRadius: 8
            }}
          >
            <Text style={{ color: 'white', fontWeight: 'bold' }}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

// Define a simple stack layout
function RootLayoutNav() {
  const { currentUser } = useAuth();

  useEffect(() => {
    (async () => {
      let { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        const permissionResponse = await Location.requestForegroundPermissionsAsync();
        status = permissionResponse.status;
      }
      if (status === 'granted') {
        try {
          const location = await Location.getCurrentPositionAsync({});
          if (currentUser) {
            const userRef = doc(db, 'Users', currentUser.uid);
            await updateDoc(userRef, {
              location: new GeoPoint(location.coords.latitude, location.coords.longitude)
            });
          }
        } catch (e) {
          console.error("Error getting location", e);
        }
      }
    })();
  }, [currentUser]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen
        name="(tabs)"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="auth" options={{ headerShown: false }} />
      <Stack.Screen name="profile_screens" options={{ headerShown: false }} />
      <Stack.Screen name="camera/index" options={{ headerShown: false }} />
      <Stack.Screen name="search/index" options={{ headerShown: false }} />
      <Stack.Screen name="productDetail/index" options={{ headerShown: false }} />
      <Stack.Screen name="cart/index" options={{ headerShown: false }} />
      <Stack.Screen name="catDetail/index" options={{ headerShown: false }} />
      <Stack.Screen name="NeedHelp" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'sora': require('../assets/fonts/sora.ttf'),
    'sora_sbold': require('../assets/fonts/sora_semibold.ttf'),
    'sora_light': require('../assets/fonts/sora_light.ttf')
  });
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    // Hide the splash screen when fonts are loaded or there's an error
    if (fontsLoaded || fontError) {
      // Use a small delay to ensure all resources are ready
      const timer = setTimeout(() => {
        SplashScreen.hideAsync().catch(() => { });
        setAppReady(true);
      }, 200);

      return () => clearTimeout(timer);
    }
  }, [fontsLoaded, fontError]);

  // If fonts are not loaded yet and there's no error, render nothing
  if (!fontsLoaded && !fontError) {
    return null;
  }

  // If there was a font loading error
  if (fontError && !fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Error loading fonts. Please restart the app.</Text>
      </View>
    );
  }

  return (
    <AuthProvider>
      <SafeAreaProvider>
        <RNStatusBar
          barStyle="dark-content"
          backgroundColor="white"
        />
        {appReady && (
          <CustomErrorBoundary>
            <RootLayoutNav />
          </CustomErrorBoundary>
        )}
      </SafeAreaProvider>
    </AuthProvider>
  );
}