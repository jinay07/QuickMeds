import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Dimensions,
  StatusBar,
  ScrollView,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors } from '../../constants/Colors';
import * as Google from 'expo-auth-session/providers/google';

const { width, height } = Dimensions.get('window');
const scale = width / 375;
const normalize = (size) => Math.round(scale * size);

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [secureTextEntry, setSecureTextEntry] = useState(true);
  const [secureConfirmEntry, setSecureConfirmEntry] = useState(true);

  // Validation states
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');

  const { signup, loginWithGoogle } = useAuth();
  const router = useRouter();
  const scrollViewRef = useRef(null);

  const [request, response, promptAsync] = Google.useAuthRequest({
    iosClientId: "891553448642-f3qkurfjpkgjbm3tsu3tk9pf37vhspf2.apps.googleusercontent.com",
    androidClientId: "891553448642-4i1bocovga0svqjfkoi20g66a35353pp.apps.googleusercontent.com",
    webClientId: "891553448642-baqhh5srijq1v68jl8q9dmaaloqpt1ao.apps.googleusercontent.com",
  });

  React.useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      handleGoogleSignIn(id_token);
    }
  }, [response]);

  const handleGoogleSignIn = async (idToken) => {
    setIsLoading(true);
    try {
      const result = await loginWithGoogle(idToken);
      if (result.success) {
        router.replace('/(tabs)/home');
      } else {
        Alert.alert('Google Login Failed', result.error);
      }
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Name validation
  const validateName = (name) => {
    const trimmedName = name ? name.trim() : '';
    if (!trimmedName || trimmedName.length === 0) {
      setNameError('Name is required');
      return false;
    }
    if (trimmedName.length < 2) {
      setNameError('Name must be at least 2 characters');
      return false;
    }
    setNameError('');
    return true;
  };

  // Email validation
  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const trimmedEmail = email ? email.trim() : '';

    if (!trimmedEmail) {
      setEmailError('Email is required');
      return false;
    }
    if (!emailRegex.test(trimmedEmail)) {
      setEmailError('Please enter a valid email');
      return false;
    }
    setEmailError('');
    return true;
  };

  // Password validation
  const validatePassword = (password) => {
    if (!password) {
      setPasswordError('Password is required');
      return false;
    }
    if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return false;
    }
    if (!/(?=.*[a-z])/.test(password)) {
      setPasswordError('Password must contain a lowercase letter');
      return false;
    }
    if (!/(?=.*[A-Z])/.test(password)) {
      setPasswordError('Password must contain an uppercase letter');
      return false;
    }
    if (!/(?=.*\d)/.test(password)) {
      setPasswordError('Password must contain a number');
      return false;
    }
    setPasswordError('');
    return true;
  };

  // Confirm Password validation
  const validateConfirmPassword = (confirmPass) => {
    if (!confirmPass) {
      setConfirmPasswordError('Please confirm your password');
      return false;
    }
    if (confirmPass !== password) {
      setConfirmPasswordError('Passwords do not match');
      return false;
    }
    setConfirmPasswordError('');
    return true;
  };

  const handleSignup = async () => {
    // Validate all inputs
    const isNameValid = validateName(name);
    const isEmailValid = validateEmail(email);
    const isPasswordValid = validatePassword(password);
    const isConfirmPasswordValid = validateConfirmPassword(confirmPassword);

    if (!isNameValid || !isEmailValid || !isPasswordValid || !isConfirmPasswordValid) {
      return;
    }

    setIsLoading(true);
    try {
      const result = await signup(email, password, name.trim());

      if (result.success) {
        Alert.alert('Success', 'Account created successfully!', [
          {
            text: 'OK',
            onPress: () => router.replace('/(tabs)/home'),
          },
        ]);
      } else {
        Alert.alert('Signup Failed', result.error || 'Failed to create account. Please try again.');
      }
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const navigateToLogin = () => {
    router.push('/auth/login');
  };

  const toggleSecureEntry = () => {
    setSecureTextEntry((prev) => !prev);
  };

  const toggleSecureConfirmEntry = () => {
    setSecureConfirmEntry((prev) => !prev);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Hero Image with QuickMeds Text - Fixed Background */}
      <View style={styles.fixedHeroContainer}>
        <Image
          source={require('../../assets/images/login.png')}
          style={styles.heroImage}
          resizeMode="cover"
        />
        <View style={styles.heroTextContainer}>
          <Text style={styles.heroText}>QuickMeds</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Spacer for Fixed Hero */}
          <View style={{ height: height * 0.38 }} />

          {/* Form Container */}
          <View style={styles.formContainer}>
            <View style={styles.dragHandleSpacer} />
            <View style={styles.dragHandleWrapper}>
              <View style={styles.dragHandle} />
            </View>
            <View style={styles.titleContainer}>
              <View style={styles.titleDivider} />
              <Text style={styles.title}>Create your account</Text>
              <View style={styles.titleDivider} />
            </View>

            {/* Name Input */}
            <View style={styles.inputGroup}>
              <View style={[styles.inputWrapper, nameError && styles.inputError]}>
                <MaterialIcons
                  name="person"
                  size={normalize(20)}
                  color={nameError ? '#ff0000' : Colors.light.primary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Enter Full Name"
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    if (nameError) validateName(text);
                  }}
                  onBlur={() => validateName(name)}
                  autoCapitalize="words"
                  placeholderTextColor="#666"
                />
              </View>
              {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
            </View>

            {/* Email Input */}
            <View style={styles.inputGroup}>
              <View style={[styles.inputWrapper, emailError && styles.inputError]}>
                <MaterialIcons
                  name="email"
                  size={normalize(20)}
                  color={emailError ? '#ff0000' : Colors.light.primary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Enter Email Address"
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (emailError) validateEmail(text);
                  }}
                  onBlur={() => validateEmail(email)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholderTextColor="#666"
                />
              </View>
              {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
            </View>

            {/* Password Input */}
            <View style={styles.inputGroup}>
              <View style={[styles.inputWrapper, passwordError && styles.inputError]}>
                <MaterialIcons
                  name="lock"
                  size={normalize(20)}
                  color={passwordError ? '#ff0000' : Colors.light.primary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Create Password"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (passwordError) validatePassword(text);
                    if (confirmPassword) validateConfirmPassword(confirmPassword);
                  }}
                  onBlur={() => validatePassword(password)}
                  secureTextEntry={secureTextEntry}
                  placeholderTextColor="#666"
                />
                <TouchableOpacity onPress={toggleSecureEntry} style={styles.eyeIcon}>
                  <MaterialIcons
                    name={secureTextEntry ? 'visibility' : 'visibility-off'}
                    size={normalize(20)}
                    color="#666"
                  />
                </TouchableOpacity>
              </View>
              {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
            </View>

            {/* Confirm Password Input */}
            <View style={styles.inputGroup}>
              <View style={[styles.inputWrapper, confirmPasswordError && styles.inputError]}>
                <MaterialIcons
                  name="lock"
                  size={normalize(20)}
                  color={confirmPasswordError ? '#ff0000' : Colors.light.primary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Confirm Password"
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (confirmPasswordError) validateConfirmPassword(text);
                  }}
                  onBlur={() => validateConfirmPassword(confirmPassword)}
                  secureTextEntry={secureConfirmEntry}
                  placeholderTextColor="#666"
                />
                <TouchableOpacity onPress={toggleSecureConfirmEntry} style={styles.eyeIcon}>
                  <MaterialIcons
                    name={secureConfirmEntry ? 'visibility' : 'visibility-off'}
                    size={normalize(20)}
                    color="#666"
                  />
                </TouchableOpacity>
              </View>
              {confirmPasswordError ? <Text style={styles.errorText}>{confirmPasswordError}</Text> : null}
            </View>

            {/* Password requirements hint */}
            <Text style={styles.hintText}>
              Password must contain: 6+ characters, uppercase, lowercase, and number
            </Text>

            {/* Continue Button */}
            <TouchableOpacity
              style={[styles.continueButton, isLoading && styles.buttonDisabled]}
              onPress={handleSignup}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.continueButtonText}>Continue</Text>
              )}
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerContainer}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.divider} />
            </View>

            {/* Social Login */}
            <View style={styles.socialContainer}>
              <TouchableOpacity
                style={styles.socialButton}
                onPress={() => promptAsync()}
                disabled={!request}
              >
                <Image
                  source={{ uri: 'https://www.gstatic.com/images/branding/product/2x/googleg_48dp.png' }}
                  style={{ width: normalize(24), height: normalize(24) }}
                  resizeMode="contain"
                />
              </TouchableOpacity>
              <TouchableOpacity style={styles.socialButton}>
                <MaterialIcons name="apple" size={normalize(24)} color="#000" />
              </TouchableOpacity>
            </View>

            {/* Login link */}
            <View style={styles.footerContainer}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity onPress={navigateToLogin}>
                <Text style={styles.signupText}> Log In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollContent: {
    flexGrow: 1,
  },
  fixedHeroContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: height * 0.4,
    zIndex: 0,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroTextContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroText: {
    fontSize: normalize(38),
    fontWeight: 'bold',
    color: '#fff',
    fontFamily: 'sora_sbold',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  formContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    marginTop: -normalize(24),
    paddingHorizontal: normalize(24),
    paddingTop: normalize(32),
    paddingBottom: normalize(20),
    minHeight: height * 0.68,
  },
  dragHandleSpacer: {
    height: normalize(10),
  },
  dragHandleWrapper: {
    position: 'absolute',
    top: normalize(8),
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  dragHandle: {
    width: normalize(44),
    height: normalize(5),
    borderRadius: normalize(3),
    backgroundColor: '#d9d9d9',
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: normalize(24),
  },
  titleDivider: {
    flex: 1,
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  title: {
    fontSize: normalize(22),
    fontWeight: 'bold',
    color: '#000',
    marginHorizontal: normalize(16),
    textAlign: 'center',
  },
  inputGroup: {
    marginBottom: normalize(20),
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: normalize(20),
    borderWidth: 1,
    borderColor: '#e0e0e0',
    paddingHorizontal: normalize(16),
    height: normalize(56),
  },
  inputError: {
    borderColor: '#ff0000',
  },
  inputIcon: {
    marginRight: normalize(12),
  },
  input: {
    flex: 1,
    fontSize: normalize(17),
    color: '#666',
    textAlignVertical: 'center',
    fontWeight: '500',
    includeFontPadding: false,
    paddingVertical: 0,
  },
  eyeIcon: {
    padding: normalize(4),
  },
  errorText: {
    color: '#ff0000',
    fontSize: normalize(12),
    marginTop: normalize(4),
    marginLeft: normalize(4),
  },
  hintText: {
    color: '#666',
    fontSize: normalize(12),
    marginBottom: normalize(16),
    marginTop: normalize(-8),
    marginLeft: normalize(4),
  },
  continueButton: {
    backgroundColor: Colors.light.primary,
    borderRadius: normalize(8),
    paddingVertical: normalize(16),
    alignItems: 'center',
    marginBottom: normalize(12),
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  continueButtonText: {
    color: '#fff',
    fontSize: normalize(17),
    fontWeight: 'bold',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: normalize(16),
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  dividerText: {
    marginHorizontal: normalize(16),
    color: '#666',
    fontSize: Platform.OS === 'android' ? 13 : normalize(14),
    lineHeight: Platform.OS === 'android' ? 18 : undefined,
    includeFontPadding: false,
    textAlign: 'center',
    paddingHorizontal: normalize(4),
    paddingVertical: 0,
    width: 32,
  },
  socialContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: normalize(16),
    marginBottom: normalize(24),
  },
  socialButton: {
    width: normalize(56),
    height: normalize(56),
    borderRadius: normalize(28),
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: normalize(20),
  },
  footerText: {
    color: '#666',
    fontSize: Platform.OS === 'android' ? 14 : normalize(14),
    lineHeight: Platform.OS === 'android' ? 20 : undefined,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  signupText: {
    color: Colors.light.primary,
    fontSize: normalize(14),
    fontWeight: '600',
    lineHeight: Platform.OS === 'android' ? 20 : undefined,
    includeFontPadding: false,
  },
});