import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
  Dimensions,
  KeyboardAvoidingView,
  Keyboard,
  ActivityIndicator
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useNavigation } from 'expo-router';
import { getFirestore, doc, setDoc, getDoc } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import BackButton from '@/components/BackButton';
import { Colors } from '@/constants/Colors';

const { width } = Dimensions.get('window');
const scale = width / 375;
const normalize = (size: number) => Math.round(scale * size);

const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32)
};

export default function EditProfileScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [hasInitialMobile, setHasInitialMobile] = useState(false);
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const nameInputRef = useRef<TextInput>(null);

  useEffect(() => {
    const fetchUserData = async () => {
      const db = getFirestore();
      const userId = currentUser?.uid || "1";
      const docRef = doc(db, "customers", userId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        setName(data.name || '');
        setEmail(data.email || currentUser?.email || '');
        setMobile(data.mobile || '');
        setHasInitialMobile(!!data.mobile);

        if (nameInputRef.current) {
          setTimeout(() => {
            nameInputRef.current?.focus();
          }, 100);
        }
      }
    };

    fetchUserData();
  }, [currentUser]);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: 'Edit Profile',
      headerTitleAlign: 'center',
      headerShown: true,
      headerStyle: {
        backgroundColor: '#fff',
        ...(Platform.OS === 'ios' && {
          shadowColor: 'transparent',
          shadowOpacity: 0,
        }),
      },
      headerTitleStyle: {
        fontSize: 18,
        fontWeight: '600',
        color: Colors.light.primary
      },
      headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
      
    });
  }, [navigation]);

  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const validateName = (text = name) => {
    const regex = /^[a-zA-Z ]+$/;
    if (!regex.test(text)) {
      setNameError('Invalid name format');
      return false;
    } else {
      setNameError('');
      return true;
    }
  };

  const validateMobile = (text = mobile) => {
    if (hasInitialMobile) return true;
    if (!text) {
      setMobileError('');
      return true;
    }
    const regex = /^[6-9]\d{9}$/;
    if (!regex.test(text)) {
      setMobileError('Must be a valid 10-digit Indian mobile number');
      return false;
    }
    setMobileError('');
    return true;
  };

  const validateEmail = (text = email) => {
    const regex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
    if (!regex.test(text)) {
      setEmailError('Invalid email format');
    } else if (text[0] === text[0].toUpperCase() || text[1] === text[1].toUpperCase()) {
      setEmailError('First letter should not be a capital alphabet');
    } else {
      setEmailError('');
    }
  };

  const saveChanges = async () => {
    const isNameValid = validateName(name);
    const isMobileValid = validateMobile(mobile);
    if (!isNameValid || (!hasInitialMobile && mobile && !isMobileValid)) {
      Alert.alert('Error', 'Please fix the errors before saving');
      return;
    }

    const db = getFirestore();
    const userId = currentUser?.uid || "1";
    const docRef = doc(db, "customers", userId);
    
    let finalMobile = mobile;
    if (!hasInitialMobile && mobile) {
        finalMobile = `+91 ${mobile}`;
    }

    const updates = {
      name: name,
      email: email,
      mobile: finalMobile
    };

    const updateData = Object.keys(updates).reduce<Record<string, string>>((acc, key) => {
      if (key in updates && updates[key as keyof typeof updates] !== '') {
        acc[key] = updates[key as keyof typeof updates];
      }
      return acc;
    }, {});

    setIsSaving(true);
    
    try {
      await setDoc(docRef, updateData, { merge: true });
      Alert.alert(
        "Success",
        "Changes are done",
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              ref={nameInputRef}
              style={styles.input}
              placeholder="Name"
              placeholderTextColor="#666"
              value={name}
              onChangeText={(text) => {
                setName(text);
                validateName(text);
              }}
            />
            {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, { color: '#999', backgroundColor: '#f9f9f9' }]} // Disabled style
              placeholder="Email"
              placeholderTextColor="#999"
              value={email}
              editable={false}
            />
            {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mobile</Text>
            <View style={[styles.mobileInputContainer, hasInitialMobile ? { backgroundColor: '#f9f9f9' } : {}]}>
              <Text style={[styles.prefixText, hasInitialMobile ? { color: '#999' } : {}]}>+91</Text>
              <TextInput
                style={[styles.mobileInput, hasInitialMobile ? { color: '#999' } : {}]}
                value={hasInitialMobile ? (mobile ? mobile.replace('+91', '').trim() : '') : mobile}
                onChangeText={(text) => {
                  setMobile(text);
                  validateMobile(text);
                }}
                editable={!hasInitialMobile}
                keyboardType="phone-pad"
                placeholder="Enter Mobile Number"
                placeholderTextColor="#999"
                maxLength={10}
              />
            </View>
            {mobileError ? <Text style={styles.errorText}>{mobileError}</Text> : null}
          </View>

        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              marginBottom: Platform.OS === 'android' && keyboardHeight > 0 ? keyboardHeight + 6 : 0,
              paddingBottom: Platform.OS === 'ios' ? insets.bottom + 10 : Math.max(insets.bottom, 10),
            }
          ]}
        >
          <TouchableOpacity 
            style={[styles.saveButton, isSaving && { opacity: 0.7 }]} 
            onPress={saveChanges}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  backButton: {
    marginLeft: 0,
    paddingHorizontal: 0
  },
  content: {
    padding: spacing.md,
    paddingTop: 20,
    paddingBottom: 20
  },
  inputGroup: {
    marginBottom: normalize(24),
  },
  mobileInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 20,
    backgroundColor: '#fff',
    paddingHorizontal: spacing.md,
  },
  prefixText: {
    fontSize: normalize(17),
    color: '#333',
    marginRight: 8,
    fontWeight: '500'
  },
  mobileInput: {
    flex: 1,
    paddingVertical: spacing.md,
    fontSize: normalize(17),
    color: '#666',
    fontWeight: Platform.OS === 'android' ? '400' : '400'
  },
  label: {
    fontSize: normalize(17),
    color: '#666',
    marginBottom: spacing.sm,
    fontWeight: 'bold'
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 20,
    padding: spacing.md,
    fontSize: normalize(17), // Matched AddAddress
    color: '#666',
    backgroundColor: '#fff',
    fontWeight: Platform.OS === 'android' ? '400' : '400'
  },
  errorText: {
    color: 'red',
    fontSize: normalize(12),
    marginTop: spacing.xs,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: '#fff'
  },
  saveButton: {
    backgroundColor: '#1D9C93',
    paddingVertical: spacing.md,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10
  },
  saveButtonText: {
    color: '#fff',
    fontSize: normalize(17),
    fontWeight: 'bold'
  }
});
