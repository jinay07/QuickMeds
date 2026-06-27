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
    KeyboardAvoidingView,
    Modal,
    Switch,
    StatusBar
} from 'react-native';
import { BlurView } from 'expo-blur';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useNavigation } from 'expo-router';
import { getFirestore, doc, setDoc, addDoc, collection, serverTimestamp, getDoc, GeoPoint, getDocs, writeBatch } from 'firebase/firestore';
import * as Location from 'expo-location';
import MapView, { Region } from 'react-native-maps';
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
        locality: '',
        location: null as { latitude: number; longitude: number } | null,
        isDefault: false
    });

    const [mapRegion, setMapRegion] = useState<Region | null>(null);
    const [isMapReady, setIsMapReady] = useState(false);
    const [isFullScreenMap, setIsFullScreenMap] = useState(!isEditMode);
    const [locationFetching, setLocationFetching] = useState(false);

    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [liveAddressTitle, setLiveAddressTitle] = useState('Selected Location');
    const [liveAddressSubtitle, setLiveAddressSubtitle] = useState('Drag map to pin location');
    const [hasConfirmedLocation, setHasConfirmedLocation] = useState(false);
    const geocodeTimeoutRef = React.useRef<any>(null);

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
                locality: existingData.locality || '',
                location: existingData.location 
                    ? { latitude: existingData.location.latitude, longitude: existingData.location.longitude }
                    : null,
                isDefault: existingData.isDefault || false
            });
        }
    }, [isEditMode]);

    useEffect(() => {
        const initializeLocation = async () => {
            if (isEditMode && existingData?.location) {
                setMapRegion({
                    latitude: existingData.location.latitude,
                    longitude: existingData.location.longitude,
                    latitudeDelta: 0.005,
                    longitudeDelta: 0.005,
                });
                return;
            }

            try {
                let { status } = await Location.requestForegroundPermissionsAsync();
                if (status === 'granted') {
                    try {
                        let loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                        setMapRegion({
                            latitude: loc.coords.latitude,
                            longitude: loc.coords.longitude,
                            latitudeDelta: 0.005,
                            longitudeDelta: 0.005,
                        });
                    } catch (locationError) {
                        console.warn("Location services might be disabled:", locationError);
                        // Fallback to a default location (e.g. India center) if failed
                        setMapRegion({
                            latitude: 20.5937,
                            longitude: 78.9629,
                            latitudeDelta: 10,
                            longitudeDelta: 10,
                        });
                    }
                } else {
                    // Fallback to a default location (e.g. India center) if denied
                    setMapRegion({
                        latitude: 20.5937,
                        longitude: 78.9629,
                        latitudeDelta: 10,
                        longitudeDelta: 10,
                    });
                }
            } catch (e) {
                console.error("Location init error", e);
            }
        };
        initializeLocation();
    }, [isEditMode]);

    const handleSearchMap = async () => {
        if (!searchQuery.trim()) return;
        setIsSearching(true);
        try {
            const geocoded = await Location.geocodeAsync(searchQuery);
            if (geocoded && geocoded.length > 0) {
                const firstResult = geocoded[0];
                setMapRegion(prev => ({
                    latitude: firstResult.latitude,
                    longitude: firstResult.longitude,
                    latitudeDelta: 0.005,
                    longitudeDelta: 0.005,
                }));
            } else {
                Alert.alert("Location Not Found", "Could not find coordinates for this address.");
            }
        } catch (error) {
            console.error("Geocoding error", error);
            Alert.alert("Search Error", "An error occurred while searching for the location.");
        } finally {
            setIsSearching(false);
        }
    };

    useEffect(() => {
        if (currentUser && !isEditMode) {
            const fetchUserProfile = async () => {
                try {
                    const userDoc = await getDoc(doc(db, 'customers', currentUser.uid));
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

            // Convert raw location to Firestore GeoPoint
            if (formData.location) {
                addressData.location = new GeoPoint(formData.location.latitude, formData.location.longitude);
            }

            // If marking as default, unset others first
            if (formData.isDefault) {
                const addressesSnap = await getDocs(collection(db, 'customers', currentUser.uid, 'addresses'));
                const batch = writeBatch(db);
                let batchUsed = false;
                addressesSnap.forEach(addrDoc => {
                    if (addrDoc.data().isDefault) {
                        batch.update(addrDoc.ref, { isDefault: false });
                        batchUsed = true;
                    }
                });
                if (batchUsed) await batch.commit();
            }

            if (isEditMode && params.id) {
                await setDoc(doc(db, 'customers', currentUser.uid, 'addresses', params.id as string), addressData, { merge: true });
            } else {
                addressData.createdAt = serverTimestamp();
                await addDoc(collection(db, 'customers', currentUser.uid, 'addresses'), addressData);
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
            headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
            
        });
    }, [navigation, isEditMode]);

    return (
        <View style={styles.safeArea}>
            <Modal 
                visible={isFullScreenMap} 
                animationType="slide" 
                transparent={false}
                statusBarTranslucent={true}
                onRequestClose={() => {
                    if (!isEditMode && !hasConfirmedLocation) {
                        router.back();
                    } else {
                        setIsFullScreenMap(false);
                    }
                }}
            >
                <View style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
                    {Platform.OS === 'ios' ? (
                        <BlurView intensity={80} tint="light" style={styles.fullScreenHeaderContainer}>
                            <View style={styles.fullScreenHeaderTop}>
                                <View style={{ position: 'absolute', left: 0, zIndex: 1, height: '100%', justifyContent: 'center' }}>
                                    <BackButton 
                                        onPress={() => {
                                            if (!isEditMode && !hasConfirmedLocation) {
                                                router.back();
                                            } else {
                                                setIsFullScreenMap(false);
                                            }
                                        }}
                                        customStyle={{ marginLeft: 0 }}
                                    />
                                </View>
                                <Text style={styles.fullScreenHeaderTitle}>Select Your Location</Text>
                            </View>
                            <View style={styles.fullScreenSearchBox}>
                                <Ionicons name="search" size={20} color="#666" style={{marginRight: 10}} />
                                <TextInput
                                    style={styles.fullScreenSearchInput}
                                    placeholder="Search for apartment, street name..."
                                    placeholderTextColor="#999"
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    onSubmitEditing={handleSearchMap}
                                />
                                {isSearching ? (
                                    <ActivityIndicator size="small" color={Colors.light.primary} />
                                ) : null}
                            </View>
                        </BlurView>
                    ) : (
                        <View style={[styles.fullScreenHeaderContainer, { paddingTop: StatusBar.currentHeight ? StatusBar.currentHeight + 10 : 40, elevation: 4 }]}>
                            <View style={styles.fullScreenHeaderTop}>
                                <View style={{ position: 'absolute', left: 0, zIndex: 1, height: '100%', justifyContent: 'center' }}>
                                    <BackButton 
                                        onPress={() => {
                                            if (!isEditMode && !hasConfirmedLocation) {
                                                router.back();
                                            } else {
                                                setIsFullScreenMap(false);
                                            }
                                        }}
                                        customStyle={{ marginLeft: 0 }}
                                    />
                                </View>
                                <Text style={styles.fullScreenHeaderTitle}>Select Your Location</Text>
                            </View>
                            <View style={styles.fullScreenSearchBox}>
                                <Ionicons name="search" size={20} color="#666" style={{marginRight: 10}} />
                                <TextInput
                                    style={styles.fullScreenSearchInput}
                                    placeholder="Search for apartment, street name..."
                                    placeholderTextColor="#999"
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    onSubmitEditing={handleSearchMap}
                                />
                                {isSearching ? (
                                    <ActivityIndicator size="small" color={Colors.light.primary} />
                                ) : null}
                            </View>
                        </View>
                    )}
                    <MapView
                        style={{ flex: 1 }}
                        initialRegion={mapRegion || undefined}
                        region={mapRegion || undefined}
                        onRegionChangeComplete={(region) => {
                            setFormData(prev => ({
                                ...prev,
                                location: {
                                    latitude: region.latitude,
                                    longitude: region.longitude
                                }
                            }));
                            setMapRegion(region);

                            // Live Reverse Geocoding
                            if (geocodeTimeoutRef.current) {
                                clearTimeout(geocodeTimeoutRef.current);
                            }
                            setLiveAddressTitle('Fetching address...');
                            setLiveAddressSubtitle('');
                            geocodeTimeoutRef.current = setTimeout(async () => {
                                try {
                                    const reverseGeocoded = await Location.reverseGeocodeAsync({
                                        latitude: region.latitude,
                                        longitude: region.longitude
                                    });
                                    if (reverseGeocoded && reverseGeocoded.length > 0) {
                                        const place = reverseGeocoded[0];
                                        const title = place.name || place.street || 'Selected Location';
                                        const subtitle = [place.city || place.subregion, place.region].filter(Boolean).join(", ");
                                        setLiveAddressTitle(title);
                                        setLiveAddressSubtitle(subtitle);
                                    } else {
                                        setLiveAddressTitle('Unknown Location');
                                        setLiveAddressSubtitle('');
                                    }
                                } catch (e) {
                                    setLiveAddressTitle('Unknown Location');
                                    setLiveAddressSubtitle('');
                                }
                            }, 800); // 800ms debounce
                        }}
                        showsUserLocation={true}
                        showsMyLocationButton={true}
                    />
                    <View style={styles.centerPinContainer} pointerEvents="none">
                        <View style={styles.tooltipContainer}>
                            <Text style={styles.tooltipTitle}>Order will be delivered here</Text>
                            <Text style={styles.tooltipSubtitle}>Place the pin to your exact location</Text>
                            <View style={styles.tooltipArrow} />
                        </View>
                        <Ionicons name="location" size={44} color="#d32f2f" style={styles.centerPinIcon} />
                    </View>
                    <View style={styles.fullScreenMapFooter}>
                        <View style={styles.liveAddressContainer}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.addressSummaryTitle} numberOfLines={1}>
                                    {liveAddressTitle}
                                </Text>
                                <Text style={styles.addressSummarySubtitle} numberOfLines={1}>
                                    {liveAddressSubtitle}
                                </Text>
                            </View>
                        </View>
                        <TouchableOpacity 
                            style={[styles.saveButton, locationFetching && { opacity: 0.7 }]} 
                            disabled={locationFetching}
                            onPress={async () => {
                                if (mapRegion) {
                                    setLocationFetching(true);
                                    try {
                                        // Reverse geocode using free on-device OS API
                                        const reverseGeocoded = await Location.reverseGeocodeAsync({
                                            latitude: mapRegion.latitude,
                                            longitude: mapRegion.longitude
                                        });

                                        if (reverseGeocoded && reverseGeocoded.length > 0) {
                                            const place = reverseGeocoded[0];
                                            setFormData(prev => ({
                                                ...prev,
                                                location: {
                                                    latitude: mapRegion.latitude,
                                                    longitude: mapRegion.longitude
                                                },
                                                pincode: place.postalCode || prev.pincode,
                                                city: place.city || place.subregion || prev.city,
                                                state: place.region || prev.state,
                                                street: place.street || place.name || prev.street,
                                                locality: place.district || place.subregion || prev.locality
                                            }));
                                        } else {
                                            // Fallback if geocoding yields no results
                                            setFormData(prev => ({
                                                ...prev,
                                                location: {
                                                    latitude: mapRegion.latitude,
                                                    longitude: mapRegion.longitude
                                                }
                                            }));
                                        }
                                    } catch (e) {
                                        console.error('Reverse geocode failed', e);
                                    } finally {
                                        setLocationFetching(false);
                                        setHasConfirmedLocation(true);
                                        setIsFullScreenMap(false);
                                    }
                                } else {
                                    setIsFullScreenMap(false);
                                }
                            }}
                        >
                            {locationFetching ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={styles.saveButtonText}>Confirm Location</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <KeyboardAvoidingView
                behavior="padding"
                keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                    {/* Interactive Map */}
                    <View style={styles.mapContainer}>
                        {mapRegion ? (
                            <View style={styles.mapWrapper}>
                                <MapView
                                    style={styles.map}
                                    initialRegion={mapRegion}
                                    scrollEnabled={false}
                                    zoomEnabled={false}
                                    pitchEnabled={false}
                                    rotateEnabled={false}
                                    onRegionChangeComplete={(region) => {
                                        setFormData(prev => ({
                                            ...prev,
                                            location: {
                                                latitude: region.latitude,
                                                longitude: region.longitude
                                            }
                                        }));
                                    }}
                                    showsUserLocation={true}
                                    showsMyLocationButton={false}
                                    onMapReady={() => setIsMapReady(true)}
                                />
                                {/* Fixed Center Pin */}
                                <View style={styles.centerPinContainer} pointerEvents="none">
                                    <Ionicons name="location" size={44} color="#d32f2f" style={styles.centerPinIcon} />
                                </View>
                            </View>
                        ) : (
                            <View style={[styles.mapWrapper, styles.mapLoading]}>
                                <ActivityIndicator size="large" color={Colors.light.primary} />
                                <Text style={{ marginTop: 10, color: '#666' }}>Fetching location map...</Text>
                            </View>
                        )}
                        <View style={styles.addressSummaryCard}>
                            <Ionicons name="location-outline" size={24} color="#333" style={{marginTop: 4, marginRight: 8}} />
                            <View style={styles.addressSummaryTextContainer}>
                                <Text style={styles.addressSummaryTitle} numberOfLines={2}>
                                    {liveAddressTitle || 'Selected Location'}
                                </Text>
                                <Text style={styles.addressSummarySubtitle} numberOfLines={2}>
                                    {liveAddressSubtitle}
                                </Text>
                            </View>
                            <TouchableOpacity style={styles.changeButton} onPress={() => setIsFullScreenMap(true)}>
                                <Text style={styles.changeButtonText}>Change</Text>
                            </TouchableOpacity>
                        </View>
                        <View style={styles.dashedDivider} />
                        <Text style={styles.sectionHeader}>Add address</Text>
                    </View>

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

                    <View style={[styles.inputGroup, styles.switchContainer]}>
                        <View>
                            <Text style={styles.label}>Set as Default</Text>
                            <Text style={styles.helperTextSwitch}>Make this your default delivery address</Text>
                        </View>
                        <Switch
                            value={formData.isDefault}
                            onValueChange={(val) => setFormData({ ...formData, isDefault: val })}
                            trackColor={{ false: '#767577', true: Colors.light.primary + '80' }}
                            thumbColor={formData.isDefault ? Colors.light.primary : '#f4f3f4'}
                        />
                    </View>

                </ScrollView>

                <SafeAreaView edges={['bottom']} style={styles.footer}>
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
                </SafeAreaView>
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
        paddingTop: spacing.md,
        paddingHorizontal: spacing.md,
        paddingBottom: 0,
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
    },
    mapContainer: {
        marginBottom: normalize(24),
    },
    mapWrapper: {
        height: normalize(220),
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#e0e0e0',
        backgroundColor: '#f9f9f9',
        justifyContent: 'center',
        alignItems: 'center'
    },
    map: {
        ...StyleSheet.absoluteFillObject,
    },
    mapLoading: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    centerPinContainer: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        marginTop: -38, // Shift up by half pin height so bottom touches center
        marginLeft: -22,
        zIndex: 2
    },
    centerPinIcon: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 5,
    },
    mapHelperText: {
        fontSize: normalize(13),
        color: '#666',
        marginTop: 8,
        textAlign: 'center',
        fontStyle: 'italic'
    },
    expandButton: {
        position: 'absolute',
        top: 10,
        right: 10,
        backgroundColor: 'rgba(255,255,255,0.9)',
        borderRadius: 20,
        padding: 8,
        zIndex: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.2,
        shadowRadius: 2,
        elevation: 3
    },
    fullScreenMapFooter: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#fff',
        padding: spacing.md,
        paddingBottom: Platform.OS === 'ios' ? spacing.xl : spacing.md,
        borderTopWidth: 1,
        borderTopColor: '#eee',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 10
    },
    switchContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    helperTextSwitch: {
        fontSize: normalize(14),
        color: '#999',
        marginTop: 4,
    },
    fullScreenHeaderContainer: {
        backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.7)' : '#fff',
        paddingTop: Platform.OS === 'ios' ? 50 : 40,
        paddingBottom: 15,
        paddingHorizontal: 16,
        zIndex: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 4
    },
    fullScreenHeaderTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 15,
        height: 40
    },
    fullScreenHeaderTitle: {
        fontSize: normalize(18),
        fontWeight: 'bold',
        color: '#1D9C93'
    },
    fullScreenSearchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        paddingHorizontal: 12,
        height: 48,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1
    },
    fullScreenSearchInput: {
        flex: 1,
        fontSize: normalize(15),
        color: '#333'
    },
    liveAddressContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        paddingHorizontal: 5
    },
    liveAddressText: {
        flex: 1,
        fontSize: normalize(15),
        color: '#333',
        fontWeight: '500'
    },
    tooltipContainer: {
        position: 'absolute',
        top: -65,
        alignSelf: 'center',
        backgroundColor: '#1C1C2A',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 8,
        alignItems: 'center',
        width: 240,
        zIndex: 10,
    },
    tooltipTitle: {
        color: '#fff',
        fontSize: normalize(14),
        fontWeight: 'bold',
        marginBottom: 2,
        textAlign: 'center',
    },
    tooltipSubtitle: {
        color: '#ccc',
        fontSize: normalize(12),
        textAlign: 'center',
    },
    tooltipArrow: {
        position: 'absolute',
        bottom: -8,
        alignSelf: 'center',
        borderLeftWidth: 8,
        borderRightWidth: 8,
        borderTopWidth: 8,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderTopColor: '#1C1C2A',
    },
    addressSummaryCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        paddingVertical: 16,
        paddingHorizontal: 4,
    },
    addressSummaryTextContainer: {
        flex: 1,
        justifyContent: 'center',
        marginRight: 10,
    },
    addressSummaryTitle: {
        fontSize: normalize(16),
        fontWeight: 'bold',
        color: '#222',
        marginBottom: 4,
    },
    addressSummarySubtitle: {
        fontSize: normalize(13),
        color: '#666',
        lineHeight: 18,
    },
    changeButton: {
        borderWidth: 1,
        borderColor: '#E91E63', // pink color matching screenshot
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
        alignSelf: 'center',
    },
    changeButtonText: {
        color: '#E91E63',
        fontSize: normalize(13),
        fontWeight: '600',
    },
    dashedDivider: {
        borderBottomWidth: 1,
        borderBottomColor: '#ddd',
        borderStyle: 'dashed',
        marginVertical: 10,
    },
    sectionHeader: {
        fontSize: normalize(16),
        fontWeight: 'bold',
        color: '#111',
        marginTop: 10,
        marginBottom: 5,
    }
});
