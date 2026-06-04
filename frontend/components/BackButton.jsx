import { StyleSheet, TouchableOpacity, Platform } from 'react-native';
import React from 'react';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/Colors';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';

// Determine if the platform is iOS
const isIOS = Platform.OS === 'ios';

// Function to normalize size for different screen dimensions
const normalize = (size) => {
  return size;
};

// Responsive padding/margin values
const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32)
};

/**
 * @param {object} props
 * @param {object} [props.customStyle]
 * @param {object} [props.customIconStyle]
 * @param {() => void} [props.onPress]
 */
const BackButton = ({ customStyle, customIconStyle = {}, onPress }) => {
  const router = useRouter();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      router.back();
    }
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      style={[styles.backButton, customStyle]}
      hitSlop={{ top: spacing.sm, bottom: spacing.sm, left: spacing.sm, right: spacing.sm }}
    >
      {isIOS ? (
        // Modern iOS back icon
        <Ionicons
          name="chevron-back"
          size={normalize(28)}
          color={Colors.light.primary
          }
          style={[styles.icon, customIconStyle]}
        />
      ) : (
        // Modern Android back icon
        <MaterialIcons
          name="arrow-back"
          size={normalize(28)}
          color={Colors.light.primary
          }
          style={[styles.icon, customIconStyle]}
        />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  backButton: {
    padding: spacing.xs,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Platform.OS === 'android' ? 3 : 0,
    marginLeft: -5 // Move slightly left
  },
  icon: {
    // Any default icon styling can go here
  }
});

export default BackButton; 