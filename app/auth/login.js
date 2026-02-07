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
  Modal,
  ScrollView,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { AntDesign } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import * as Google from 'expo-auth-session/providers/google';
import { setPersistence, browserLocalPersistence, browserSessionPersistence, inMemoryPersistence } from 'firebase/auth';
import { auth } from '../../config/FirebaseConfig';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');
const scale = width / 375;
const normalize = (size) => Math.round(scale * size);

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [secureTextEntry, setSecureTextEntry] = useState(true);
  const [forgotPasswordVisible, setForgotPasswordVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Validation states
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const { login, resetPassword, loginWithGoogle } = useAuth();
  const router = useRouter();
  const scrollViewRef = useRef(null);

  const [request, response, promptAsync] = Google.useAuthRequest({
    iosClientId: "891553448642-f3qkurfjpkgjbm3tsu3tk9pf37vhspf2.apps.googleusercontent.com",
    androidClientId: "YOUR_ANDROID_CLIENT_ID.apps.googleusercontent.com",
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

  // Email validation
  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      setEmailError('Email is required');
      return false;
    }
    if (!emailRegex.test(email)) {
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
    setPasswordError('');
    return true;
  };

  const handleLogin = async () => {
    // Validate inputs
    const isEmailValid = validateEmail(email);
    const isPasswordValid = validatePassword(password);

    if (!isEmailValid || !isPasswordValid) {
      return;
    }

    setIsLoading(true);
    try {
      // Handle Remember Me
      // Valid values for React Native with standard Firebase SDK are usually 'local' by default.
      // Explicitly setting persistence might not be needed if 'local' is desired, but to toggle 'none' vs 'local':
      // Note: React Native Firebase SDK behaves differently than Web SDK.
      // Assuming Web SDK usage (as per imports):
      // await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);

      const result = await login(email, password);

      if (result.success) {
        router.replace('/(tabs)/home');
      } else if (result.code === 'auth/user-not-found') {
        Alert.alert('Email not found', 'Redirecting to Sign Up');
        router.replace('/auth/signup');
      } else {
        Alert.alert('Login Failed', result.error || 'Please check your credentials and try again.');
      }
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const navigateToSignup = () => {
    router.push('/auth/signup');
  };

  const toggleSecureEntry = () => {
    setSecureTextEntry((prev) => !prev);
  };

  const handleForgotPassword = async () => {
    if (!resetEmail) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(resetEmail)) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    setResetLoading(true);
    try {
      const result = await resetPassword(resetEmail);

      if (result.success) {
        Alert.alert(
          'Password Reset Email Sent',
          'Please check your email for instructions to reset your password.',
          [
            {
              text: 'OK',
              onPress: () => setForgotPasswordVisible(false),
            },
          ]
        );
        setResetEmail('');
      } else {
        Alert.alert('Error', result.error || 'Failed to send password reset email');
      }
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
        keyboardVerticalOffset={0}
      >
        {/* Hero Image with QuickMeds Text - Fixed Background */}
        <View style={styles.fixedHeroContainer}>
          <Image
            source={require('../../assets/login.png')}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.heroTextContainer}>
            <Text style={styles.heroText}>QuickMeds</Text>
          </View>
        </View>

        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Spacer for Fixed Hero */}
          <View style={{ height: height * 0.4 }} />

          {/* Form Container */}
          <View style={styles.formContainer}>
            <Text style={styles.title}>Log in or sign up</Text>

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
                  placeholder="Enter Password"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (passwordError) validatePassword(text);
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

            <View style={styles.optionsRow}>
              <TouchableOpacity
                style={styles.rememberMeContainer}
                onPress={() => setRememberMe(!rememberMe)}
              >
                <MaterialIcons
                  name={rememberMe ? "check-box" : "check-box-outline-blank"}
                  size={normalize(20)}
                  color={Colors.light.primary}
                />
                <Text style={styles.rememberMeText}>Remember me</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setForgotPasswordVisible(true)}
              >
                <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            {/* Continue Button */}
            <TouchableOpacity
              style={[styles.continueButton, isLoading && styles.buttonDisabled]}
              onPress={handleLogin}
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
                <AntDesign name="google" size={normalize(24)} color="#DB4437" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.socialButton}>
                <MaterialIcons name="apple" size={normalize(24)} color="#000" />
              </TouchableOpacity>
            </View>

            {/* Sign up link */}
            <View style={styles.footerContainer}>
              <Text style={styles.footerText}>Don't have an account? </Text>
              <TouchableOpacity onPress={navigateToSignup}>
                <Text style={styles.signupText}>Sign Up</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Password Reset Modal */}
      <Modal
        visible={forgotPasswordVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setForgotPasswordVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reset Password</Text>
              <TouchableOpacity
                onPress={() => setForgotPasswordVisible(false)}
                style={styles.closeButton}
              >
                <MaterialIcons name="close" size={normalize(24)} color="#333" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalText}>
              Enter your email address and we'll send you instructions to reset your password.
            </Text>

            <View style={styles.inputWrapper}>
              <MaterialIcons
                name="email"
                size={normalize(20)}
                color={Colors.light.primary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Email"
                value={resetEmail}
                onChangeText={setResetEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor="#666"
              />
            </View>

            <TouchableOpacity
              style={[styles.continueButton, resetLoading && styles.buttonDisabled]}
              onPress={handleForgotPassword}
              disabled={resetLoading}
              activeOpacity={0.8}
            >
              {resetLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.continueButtonText}>Send Reset Link</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroContainer: {
    // Removed to use fixedHeroContainer
  },
  fixedHeroContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: height * 0.4, // Match Sign Up height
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
    fontSize: normalize(32),
    fontWeight: 'bold',
    color: '#fff',
    fontFamily: 'sora_sbold',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  formContainer: {
    flex: 1,
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    marginTop: -normalize(24),
    paddingHorizontal: normalize(24),
    paddingTop: normalize(32),
    paddingBottom: normalize(100),
    minHeight: height * 0.7, // Ensure it covers enough space
  },
  title: {
    fontSize: normalize(22),
    fontWeight: 'bold',
    color: '#000',
    marginBottom: normalize(24),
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
    height: normalize(56), // Fixed height matching sign up/login consistency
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
    height: '100%',
    textAlignVertical: 'center', // for Android
    fontWeight: '500',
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
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: normalize(20),
    marginTop: normalize(4),
  },
  rememberMeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rememberMeText: {
    color: '#666',
    fontSize: normalize(14),
    marginLeft: normalize(8),
  },
  forgotPasswordText: {
    color: Colors.light.primary,
    fontSize: normalize(14),
    fontWeight: '500',
  },
  continueButton: {
    backgroundColor: Colors.light.primary,
    borderRadius: normalize(8),
    paddingVertical: normalize(16),
    alignItems: 'center',
    marginBottom: normalize(20),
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
    marginVertical: normalize(24),
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  dividerText: {
    marginHorizontal: normalize(16),
    color: '#666',
    fontSize: normalize(14),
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
    fontSize: normalize(14),
  },
  signupText: {
    color: Colors.light.primary,
    fontSize: normalize(14),
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: normalize(20),
  },
  modalContainer: {
    backgroundColor: 'white',
    borderRadius: normalize(16),
    padding: normalize(24),
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: normalize(16),
  },
  modalTitle: {
    fontSize: normalize(18),
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: normalize(4),
  },
  modalText: {
    fontSize: normalize(14),
    color: '#666',
    marginBottom: normalize(20),
    lineHeight: normalize(20),
  },
});