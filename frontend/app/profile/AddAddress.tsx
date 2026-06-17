import React, { useState, useEffect } from 'react';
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
    ActivityIndicator,
    KeyboardAvoidingView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useNavigation } from 'expo-router';
import { getFirestore, doc, setDoc, addDoc, collection, serverTimestamp, getDoc } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import BackButton from '@/components/BackButton';
import { Colors } from '@/constants/Colors';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';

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

export default function AddAddress() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const { currentUser } = useAuth();
    const db = getFirestore();

    const isEditMode = params.mode === 'edit';
    const existingData = params.data ? JSON.parse(params.data as string) : null;

    const [formData, setFormData] = useState({
        name: '',
        mobile: '+91 ',
        pincode: '',
        houseNo: '',
        street: '',
        type: 'Home', // Home, Work, Other
        city: '',
        state: '',
        locality: ''
    });

    const [loading, setLoading] = useState(false);
    const [fetchingPincode, setFetchingPincode] = useState(false);

    useEffect(() => {
        if (isEditMode && existingData) {
            setFormData({
                name: existingData.name || '',
                mobile: existingData.mobile || '+91 ',
                pincode: existingData.pincode || '',
                houseNo: existingData.houseNo || '',
                street: existingData.street || '',
                type: existingData.type || 'Home',
                city: existingData.city || '',
                state: existingData.state || '',
                locality: existingData.locality || ''
            });
        }
    }, [isEditMode]);

    useEffect(() => {
        if (currentUser && !isEditMode) {
            const fetchUserProfile = async () => {
                try {
                    const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
                    if (userDoc.exists()) {
                        const data = userDoc.data();
                        let mobile = String(data.mobile || '');
                        if (mobile && !mobile.startsWith('+91')) {
                            mobile = '+91 ' + mobile.trim();
                        } else if (!mobile) {
                            mobile = '+91 ';
                        }

                        setFormData(prev => ({
                            ...prev,
                            name: data.name || prev.name,
                            mobile: mobile || prev.mobile
                        }));
                    }
                } catch (error) {
                    console.error("Error fetching user profile", error);
                }
            };
            fetchUserProfile();
        }
    }, [currentUser, isEditMode]);

    const fetchPincodeDetails = async (pincode: string) => {
        if (pincode.length !== 6) return;

        setFetchingPincode(true);
        try {
            const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
            const data = await response.json();

            if (data && data[0].Status === 'Success') {
                const details = data[0].PostOffice[0];
                setFormData(prev => ({
                    ...prev,
                    city: details.District,
                    state: details.State,
                    locality: details.Name !== details.District ? details.Name : ''
                }));
            } else {
                // Silently fail or show inline error if needed
            }
        } catch (error) {
            console.error('Error fetching pincode:', error);
        } finally {
            setFetchingPincode(false);
        }
    };

    const handlePincodeChange = (text: string) => {
        // Only allow numbers
        const cleaned = text.replace(/[^0-9]/g, '');
        setFormData(prev => ({ ...prev, pincode: cleaned }));

        if (cleaned.length === 6) {
            fetchPincodeDetails(cleaned);
        } else {
            setFormData(prev => ({ ...prev, city: '', state: '', locality: '' }));
        }
    };

    const handleSave = async () => {
        if (!currentUser) {
            Alert.alert('Error', 'You must be logged in');
            return;
        }

        if (!formData.name || !formData.mobile || !formData.pincode || !formData.houseNo || !formData.street) {
            Alert.alert('Missing Fields', 'Please fill all mandatory fields (*)');
            return;
        }

        if (formData.pincode.length !== 6) {
            Alert.alert('Invalid Pincode', 'Please enter a valid 6-digit pincode');
            return;
        }

        setLoading(true);
        try {
            const addressData: any = {
                ...formData,
                userId: currentUser.uid,
                updatedAt: serverTimestamp()
            };

            if (isEditMode && params.id) {
                await setDoc(doc(db, 'users', currentUser.uid, 'addresses', params.id as string), addressData, { merge: true });
            } else {
                addressData.createdAt = serverTimestamp();
                await addDoc(collection(db, 'users', currentUser.uid, 'addresses'), addressData);
            }

            router.back();
        } catch (error) {
            console.error('Error saving address:', error);
            Alert.alert('Error', 'Failed to save address');
        } finally {
            setLoading(false);
        }
    };

    const navigation = useNavigation();

    useEffect(() => {
        navigation.setOptions({
            headerTitle: isEditMode ? 'Edit Address' : 'Add Address',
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
            headerLeft: () => <BackButton customStyle={{ marginLeft: 0, paddingHorizontal: 0 }} />,
            headerLeftContainerStyle: {
                paddingLeft: 15,
            },
        });
    }, [navigation, isEditMode]);

    return (
        <View style={styles.safeArea}>
            <KeyboardAvoidingView
                behavior="padding"
                keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Deliver To*</Text>
                        <TextInput
                            style={styles.input}
                            placeholderTextColor="#666"
                            value={formData.name}
                            onChangeText={text => setFormData({ ...formData, name: text })}
                            placeholder="Name"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Mobile Number*</Text>
                        <TextInput
                            style={styles.input}
                            placeholderTextColor="#666"
                            value={formData.mobile}
                            onChangeText={text => setFormData({ ...formData, mobile: text })}
                            placeholder="+91 0000000000"
                            keyboardType="phone-pad"
                        />
                    </View>

                    <Text style={styles.helperText}>For all delivery related communication</Text>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Pincode*</Text>
                        <View style={styles.pincodeContainer}>
                            <TextInput
                                style={[styles.input, { flex: 0.4, marginRight: 10}]}
                                placeholderTextColor="#666"
                                value={formData.pincode}
                                onChangeText={handlePincodeChange}
                                placeholder="Pincode"
                                keyboardType="numeric"
                                maxLength={6}
                            />
                            <View style={styles.locationDisplay}>
                                {fetchingPincode ? (
                                    <ActivityIndicator size="small" color="#666" />
                                ) : (
                                    <Text style={styles.locationText}>
                                        {[formData.locality, formData.city, formData.state].filter(Boolean).join(', ') || 'Location details'}
                                    </Text>
                                )}
                            </View>
                        </View>
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>House Number and Building*</Text>
                        <TextInput
                            style={[styles.input, { fontWeight: Platform.OS === 'android' ? '500' : '500' }]}
                            placeholderTextColor="#666"
                            value={formData.houseNo}
                            onChangeText={text => setFormData({ ...formData, houseNo: text })}
                            placeholder="H No, Building, Apartment"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Street Name*</Text>
                        <TextInput
                            style={[styles.input, { fontWeight: Platform.OS === 'android' ? '500' : '500' }]}
                            placeholderTextColor="#666"
                            value={formData.street}
                            onChangeText={text => setFormData({ ...formData, street: text })}
                            placeholder="Street, Area, Colony"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Address Type*</Text>
                        <View style={styles.typeContainer}>
                            {['Home', 'Work', 'Other'].map(type => (
                                <TouchableOpacity
                                    key={type}
                                    style={[
                                        styles.typeChip,
                                        formData.type === type && styles.activeTypeChip
                                    ]}
                                    onPress={() => setFormData({ ...formData, type })}
                                    activeOpacity={0.7}
                                >
                                    <View style={styles.chipInner}>
                                        <Ionicons
                                            name={type === 'Home' ? 'home' : type === 'Work' ? 'briefcase' : 'location'}
                                            size={17}
                                            color={formData.type === type ? '#fff' : '#666'}
                                        />
                                        <Text
                                            style={[
                                                styles.typeText,
                                                formData.type === type && styles.activeTypeText
                                            ]}
                                            maxFontSizeMultiplier={1}
                                        >
                                            {type}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                </ScrollView>

                <View style={styles.footer}>
                    <TouchableOpacity
                        style={[styles.saveButton, loading && { opacity: 0.7 }]}
                        onPress={handleSave}
                        disabled={loading}
                    >
                        {loading ? (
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
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
        backgroundColor: '#fff'
    },
    backButton: {
        marginLeft: 0,
        paddingHorizontal: 0
    },
    headerTitle: {
        fontSize: normalize(20),
        fontWeight: '600',
        marginLeft: spacing.md,
        color: '#333'
    },
    content: {
        padding: spacing.md,
        paddingTop: 20, // Slight down
        paddingBottom: 20 // More space for scrolling above keyboard
    },
    inputGroup: {
        marginBottom: normalize(24),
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
        fontSize: normalize(17),
        color: '#666',
        backgroundColor: '#fff',
        fontWeight: Platform.OS === 'android' ? '500' : '500'
    },
    helperText: {
        fontSize: normalize(15),
        color: '#999',
        marginTop: -spacing.md,
        marginBottom: spacing.lg
    },
    pincodeContainer: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    locationDisplay: {
        flex: 0.6,
        padding: spacing.md,
        justifyContent: 'center'
    },
    locationText: {
        fontSize: normalize(14),
        color: '#666',
        fontWeight: 'bold'
    },
    typeContainer: {
        flexDirection: 'row',
        gap: spacing.sm
    },
    typeChip: {
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#e0e0e0',
        backgroundColor: '#fff'
    },
    activeTypeChip: {
        backgroundColor: Colors.light.primary,
        borderColor: Colors.light.primary
    },
    chipInner: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sm,
        paddingHorizontal: normalize(20),
        gap: 6
    },
    typeText: {
        fontSize: normalize(14),
        color: '#666',
        fontWeight: '400',
        includeFontPadding: false
    },
    activeTypeText: {
        color: '#fff',
        fontWeight: '600'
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
        marginBottom: 10 // Lift up slightly
    },
    saveButtonText: {
        color: '#fff',
        fontSize: normalize(17),
        fontWeight: 'bold'
    }
});
