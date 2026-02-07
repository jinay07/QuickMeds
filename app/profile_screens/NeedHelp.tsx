import React from "react";
import { SafeAreaView, KeyboardAvoidingView, StyleSheet, Dimensions, Platform } from "react-native";
import { useRouter, useNavigation } from "expo-router";
import BackButton from "@/components/BackButton";
import EmptyState from "@/components/EmptyState";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

const widthScale = SCREEN_WIDTH / 375;
const heightScale = SCREEN_HEIGHT / 812;
const scale = Math.min(widthScale, heightScale);

const normalize = (size: number) => {
  const newSize = size * scale;
  if (Platform.OS === 'ios') {
    return Math.round(newSize);
  }
  return Math.round(newSize * 1.0);
};

const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32)
};

export default function NeedHelp() {
  const router = useRouter();
  const navigation = useNavigation();

  React.useEffect(() => {
    navigation.setOptions({
      headerTitle: 'Need Help',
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
    });
  }, [navigation]);

  return (
    <SafeAreaView style={[styles.safeArea, isIOS && { marginTop: -normalize(15) }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        <EmptyState
          icon="work"
          title="Help Center"
          subtitle="Our support system is being set up. Contact us directly for assistance!"
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  headerBackButton: {
    marginLeft: 0,
    paddingHorizontal: 0,
  }
});