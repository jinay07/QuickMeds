import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  StatusBar,
  Platform,
  Dimensions,
  ActivityIndicator,
  Modal,
  ScrollView,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useNavigation } from 'expo-router';
import { Ionicons, MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, Camera } from 'expo-camera';
import { Colors } from '@/constants/Colors';
import BackButton from '@/components/BackButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

// ⚙️ Change this to your computer's local IP when testing on a physical device
// For Android Emulator: http://10.0.2.2:5000
// For iOS Simulator: http://localhost:5000
// For physical device: http://<YOUR_LOCAL_IP>:5000
const OCR_API_URL = 'https://quickmeds-l0dz.onrender.com/scan-medicine';

type MedicineResult = {
  name: string;
  generic?: string;
  manufacturer?: string;
  uses?: string;
  dosage?: string;
};

type ScanResult = {
  success: boolean;
  ocr_text?: string;
  corrected_text?: string | null;
  confidence?: number;
  medicine_found?: boolean;
  medicine?: MedicineResult;
  message?: string;
  source?: string;
};

export default function CameraScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [photoUsed, setPhotoUsed] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [showResultModal, setShowResultModal] = useState<boolean>(false);
  const cameraRef = useRef<any>(null);
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const abortControllerRef = useRef<AbortController | null>(null);
  const isUserRetakeRef = useRef(false);
  const [autoScanNext, setAutoScanNext] = useState(false);
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
    })();
  }, []);

  const handleTakePhoto = async () => {
    if (cameraRef.current) {
      try {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.7,   // Reduces upload size ~50% with no visible OCR accuracy loss
        });
        if (photo && photo.uri) {
          setImage(photo.uri);
          if (autoScanNext) {
            setPhotoUsed(true);
          }
        }
      } catch (error) {
        console.error('Error capturing photo:', error);
        Alert.alert('Error', 'Failed to capture photo');
      }
    }
  };

  const handleChooseFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Sorry, we need camera roll permissions to make this work!');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.7,   // Reduces upload size without hurting OCR
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImage(result.assets[0].uri);
        if (autoScanNext) {
          setPhotoUsed(true);
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image from gallery');
    }
  };

  const handleUsePhoto = () => {
    if (image) {
      setPhotoUsed(true);
    }
  };

  const handleSearchMedicinePress = async () => {
    if (!image) return;

    setIsScanning(true);
    setScanResult(null);
    isUserRetakeRef.current = false;

    // Abort the request automatically after 60 seconds
    abortControllerRef.current = new AbortController();
    const timeoutId = setTimeout(() => abortControllerRef.current?.abort(), 60000);

    try {
      const formData = new FormData();
      const filename = image.split('/').pop() || 'photo.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const mimeType = match ? `image/${match[1]}` : 'image/jpeg';

      formData.append('image', {
        uri: image,
        name: filename,
        type: mimeType,
      } as any);

      const response = await fetch(OCR_API_URL, {
        method: 'POST',
        body: formData,
        signal: abortControllerRef.current.signal,
      });

      clearTimeout(timeoutId);

      const data: ScanResult = await response.json();
      setScanResult(data);

      const textToSearch = data.corrected_text || data.ocr_text;
      if (textToSearch) {
        router.replace({ pathname: '/search', params: { q: textToSearch } });
      } else {
        // Nothing detected — go to search screen to show the custom not-found UI
        router.replace({ pathname: '/search', params: { ocrFailed: 'true' } });
      }
    } catch (error: any) {
      clearTimeout(timeoutId);

      // If user aborted to retake, exit silently without alert or loading stop (which is handled by handleClickAgain)
      if (isUserRetakeRef.current) {
        return;
      }

      console.error('OCR API error:', error);

      if (error?.name === 'AbortError') {
        Alert.alert(
          'Scan Timed Out',
          'The scan took too long. Please try again with a clearer image or check your connection.',
          [{ text: 'Try Again' }]
        );
      } else {
        Alert.alert(
          'Connection Error',
          'Could not reach the medicine recognition server. Please check your internet connection and try again.',
          [{ text: 'OK' }]
        );
      }
    } finally {
      if (!isUserRetakeRef.current) {
        setIsScanning(false);
      }
    }
  };

  const handleTakeAgain = () => {
    setImage(null);
    setPhotoUsed(false);
    setScanResult(null);
    setAutoScanNext(false); // Make sure it doesn't auto-scan on manual retake
  };

  const handleClickAgain = () => {
    isUserRetakeRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setImage(null);
    setPhotoUsed(false);
    setScanResult(null);
    setIsScanning(false);
    setAutoScanNext(true); // Flag to automatically scan the next taken photo
  };

  // Auto-scan when returning with autoScanNext flag and a new photo
  useEffect(() => {
    if (image && photoUsed && autoScanNext) {
      setAutoScanNext(false);
      // Give UI a tiny bit of time to render the image before blocking with scan
      setTimeout(() => {
        handleSearchMedicinePress();
      }, 50);
    }
  }, [image, photoUsed, autoScanNext]);

  const handleCrossIcon = () => {
    if (photoUsed) {
      setPhotoUsed(false);
    } else {
      router.back();
    }
  };

  const goBack = () => {
    router.back();
  };

  useEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation, photoUsed]);

  // Scanning line sweeps up and down over the image while isScanning is true
  useEffect(() => {
    if (isScanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanLineAnim, { toValue: 1, duration: 1800, useNativeDriver: true }),
          Animated.timing(scanLineAnim, { toValue: 0, duration: 1800, useNativeDriver: true }),
        ])
      ).start();
    } else {
      scanLineAnim.stopAnimation();
      scanLineAnim.setValue(0);
    }
  }, [isScanning]);

  if (hasPermission === null) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.whiteSafeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <View style={styles.loadingContent}>
          <MaterialIcons name="camera" size={60} color={Colors.light.primary} />
          <Text style={styles.loadingText}>Requesting camera permission...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (hasPermission === false) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.whiteSafeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <View style={styles.loadingContent}>
          <MaterialIcons name="no-photography" size={60} color="#FF6B6B" />
          <Text style={styles.noAccessText}>No access to camera</Text>
          <Text style={styles.subText}>Camera access is needed to take photos</Text>
          <TouchableOpacity style={styles.button} onPress={goBack}>
            <Text style={styles.buttonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.mainContainer}>
      {photoUsed ? (
        // Photo Captured State — scan medicine
        <View style={styles.photoUsedMainContainer}>
          <StatusBar barStyle="dark-content" backgroundColor="#ffffff" translucent={false} />
          <SafeAreaView edges={['top']} style={{ backgroundColor: '#fff' }} />
          <View style={{ 
            height: 56, 
            backgroundColor: '#fff', 
            flexDirection: 'row', 
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <View style={{ position: 'absolute', left: 15, zIndex: 1 }}>
              <BackButton onPress={() => setPhotoUsed(false)} customStyle={{ marginLeft: 0 }} />
            </View>
            <Text style={{
              color: Colors.light.primary,
              fontWeight: '600',
              fontSize: 18,
            }}>Scan Medicine</Text>
          </View>
          <View style={styles.photoUsedContentContainer}>
            <View style={styles.photoDisplayArea}>
              <View style={styles.photoDisplayWrapper}>
                <Image source={{ uri: image || '' }} style={styles.usedPhotoImage} />
                {/* Scanning laser line overlay */}
                {isScanning && (
                  <Animated.View
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      height: 3,
                      backgroundColor: Colors.light.primary,
                      opacity: 0.9,
                      transform: [{
                        translateY: scanLineAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, SCREEN_WIDTH - 3],
                        }),
                      }],
                      shadowColor: Colors.light.primary,
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: 1,
                      shadowRadius: 10,
                      elevation: 6,
                    }}
                  />
                )}
              </View>
              <Text style={styles.scanHintText}>
                Point at medicine packaging, strip, or label
              </Text>
            </View>

            <View style={styles.photoUsedActions}>
              {isScanning ? (
                <View style={{ alignItems: 'center', paddingVertical: 8, width: '100%' }}>
                  <Text style={[styles.searchMedicineText, { color: Colors.light.primary, fontSize: 18, marginBottom: 4 }]}>
                    Searching for your medicine...
                  </Text>
                  <Text style={{ color: '#555', fontSize: 16, fontWeight: '500', marginBottom: 24 }}>
                    Hang tight!
                  </Text>
                  
                  <TouchableOpacity onPress={handleClickAgain} style={{ padding: 10 }}>
                    <Text style={{ color: '#555', fontSize: 15, fontWeight: '500' }}>
                      Not a clear image?{' '}
                      <Text style={{ color: Colors.light.primary, textDecorationLine: 'underline', fontWeight: '600' }}>
                        Click again
                      </Text>
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.searchMedicineButton}
                    onPress={handleSearchMedicinePress}
                  >
                    <Text style={styles.searchMedicineText}>Search Medicine</Text>
                    {isIOS ? (
                      <Ionicons name="search" size={20} color="#fff" style={styles.searchMedicineIcon} />
                    ) : (
                      <MaterialCommunityIcons name="magnify" size={20} color="#fff" style={styles.searchMedicineIcon} />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.retakeButton} onPress={handleTakeAgain}>
                    <Text style={styles.retakeButtonText}>Retake Photo</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            <SafeAreaView edges={['bottom']} style={styles.whiteSafeAreaBottom} />
          </View>
        </View>
      ) : image ? (
        // Preview State
        <View style={styles.whiteSafeAreaContainer}>
          <StatusBar barStyle="dark-content" backgroundColor="#ffffff" translucent={false} />
          <SafeAreaView edges={['top']} style={styles.whiteSafeAreaTop} />
          <View style={styles.previewContainer}>
            <View style={styles.imageBoxContainer}>
              <Image source={{ uri: image }} style={styles.previewImage} />
            </View>

            <View style={styles.previewControls}>
              <TouchableOpacity
                style={styles.previewButton}
                onPress={handleTakeAgain}
              >
                <Text style={styles.previewButtonText}>Retake</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.previewButton}
                onPress={handleUsePhoto}
              >
                <Text style={styles.previewButtonText}>Use Photo</Text>
              </TouchableOpacity>
            </View>
          </View>
          <SafeAreaView edges={['bottom']} style={styles.whiteSafeAreaBottom} />
        </View>
      ) : (
        // Camera Viewfinder State
        <View style={styles.cameraWrapper}>
          <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
          <CameraView
            style={StyleSheet.absoluteFillObject}
            facing="back"
            ref={cameraRef}
          />

          {/* Floating UI Overlays */}
          <TouchableOpacity
            style={[styles.floatingButton, styles.floatingLeftButton]}
            onPress={goBack}
          >
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.floatingButton, styles.floatingRightButton]}
            onPress={handleChooseFromGallery}
          >
            <Ionicons name="images" size={24} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.captureContainer}>
            <TouchableOpacity
              style={[styles.captureButton, { paddingBottom: Math.max(insets.bottom, 24) + (Platform.OS === 'android' ? 24 : 0) }]}
              onPress={handleTakePhoto}
            >
              <Text style={styles.captureButtonText}>Capture</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── OCR Result Modal ── */}
      <Modal
        visible={showResultModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowResultModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Scan Result</Text>
              <TouchableOpacity onPress={() => setShowResultModal(false)}>
                <Ionicons name="close-circle" size={28} color="#aaa" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {scanResult?.success && scanResult.medicine_found ? (
                <>
                  {/* Confidence Badge */}
                  <View style={styles.confidenceBadge}>
                    <MaterialIcons name="verified" size={18} color="#fff" />
                    <Text style={styles.confidenceText}>
                      Match Confidence: {scanResult.confidence?.toFixed(0)}%
                    </Text>
                  </View>

                  {/* OCR → Corrected */}
                  <View style={styles.correctionRow}>
                    <View style={styles.correctionBox}>
                      <Text style={styles.correctionLabel}>OCR Detected</Text>
                      <Text style={styles.correctionValue} numberOfLines={2}>
                        {scanResult.ocr_text || '—'}
                      </Text>
                    </View>
                    <Ionicons name="arrow-forward" size={20} color={Colors.light.primary} style={{ alignSelf: 'center' }} />
                    <View style={[styles.correctionBox, styles.correctionBoxRight]}>
                      <Text style={styles.correctionLabel}>Corrected To</Text>
                      <Text style={[styles.correctionValue, { color: Colors.light.primary }]} numberOfLines={2}>
                        {scanResult.corrected_text || '—'}
                      </Text>
                    </View>
                  </View>

                  {/* Medicine Card */}
                  <View style={styles.medicineCard}>
                    <Text style={styles.medicineName}>{scanResult.medicine?.name}</Text>

                    {scanResult.medicine?.generic ? (
                      <View style={styles.medicineRow}>
                        <Text style={styles.medicineRowLabel}>Generic Name</Text>
                        <Text style={styles.medicineRowValue}>{scanResult.medicine.generic}</Text>
                      </View>
                    ) : null}

                    {scanResult.medicine?.manufacturer ? (
                      <View style={styles.medicineRow}>
                        <Text style={styles.medicineRowLabel}>Manufacturer</Text>
                        <Text style={styles.medicineRowValue}>{scanResult.medicine.manufacturer}</Text>
                      </View>
                    ) : null}

                    {scanResult.medicine?.uses ? (
                      <View style={styles.medicineRow}>
                        <Text style={styles.medicineRowLabel}>Uses</Text>
                        <Text style={styles.medicineRowValue} numberOfLines={4}>
                          {scanResult.medicine.uses}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </>
              ) : (
                // Not found state
                <View style={styles.notFoundContainer}>
                  <MaterialIcons name="search-off" size={64} color="#ccc" />
                  <Text style={styles.notFoundTitle}>Medicine Not Found</Text>
                  <Text style={styles.notFoundSub}>
                    {scanResult?.ocr_text
                      ? `OCR detected: "${scanResult.ocr_text}"\n\nNo match found in our database.`
                      : scanResult?.message || 'No text could be read from the image.'}
                  </Text>
                </View>
              )}

              {/* Action Buttons */}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalActionBtn}
                  onPress={() => {
                    setShowResultModal(false);
                    handleTakeAgain();
                  }}
                >
                  <Text style={styles.modalActionBtnText}>Scan Again</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalActionBtn, styles.modalActionBtnPrimary]}
                  onPress={() => {
                    setShowResultModal(false);
                    router.replace('/(tabs)/home');
                  }}
                >
                  <Text style={[styles.modalActionBtnText, { color: '#fff' }]}>Go Home</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  whiteSafeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  whiteSafeAreaContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  whiteSafeAreaTop: {
    flex: 0,
    backgroundColor: '#ffffff',
  },
  whiteSafeAreaBottom: {
    flex: 0,
    backgroundColor: '#ffffff',
  },
  loadingContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
  },
  loadingText: {
    color: Colors.light.text,
    fontSize: 18,
    textAlign: 'center',
    marginTop: 20,
    fontWeight: Platform.OS === 'android' ? '400' : '500',
  },
  noAccessText: {
    color: Colors.light.text,
    fontSize: 22,
    textAlign: 'center',
    marginTop: 20,
    fontWeight: Platform.OS === 'android' ? '600' : 'bold',
  },
  subText: {
    color: Colors.light.text,
    opacity: 0.7,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 30,
  },
  button: {
    backgroundColor: Colors.light.primary,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    width: '80%',
    maxWidth: 300,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: Platform.OS === 'android' ? '500' : '600',
    textAlign: 'center',
  },
  cameraWrapper: {
    flex: 1,
    width: '100%',
  },
  floatingButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 40,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  floatingLeftButton: {
    left: 20,
  },
  floatingRightButton: {
    right: 20,
  },
  captureContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.light.primary,
  },
  captureButton: {
    width: '100%',
    backgroundColor: Colors.light.primary,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  previewContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 80,
  },
  imageBoxContainer: {
    width: SCREEN_WIDTH * 0.72,
    height: SCREEN_WIDTH * 0.96,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 4,
    backgroundColor: '#fafafa',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  previewControls: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 20 : 15,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewButton: {
    width: SCREEN_WIDTH * 0.42,
    backgroundColor: Colors.light.primary,
    paddingVertical: 14,
    borderRadius: 8,
    marginHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  previewButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  photoUsedMainContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  photoUsedTopSafeArea: {
    flex: 0,
    backgroundColor: '#ffffff',
  },
  photoUsedContentContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  photoDisplayArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
  },
  photoDisplayWrapper: {
    width: SCREEN_WIDTH * 0.85,
    height: SCREEN_WIDTH * 1.0,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    backgroundColor: '#fafafa',
    overflow: 'hidden',
  },
  usedPhotoImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  scanHintText: {
    marginTop: 12,
    color: Colors.light.grey2,
    fontSize: 13,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  photoUsedActions: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    gap: 10,
  },
  searchMedicineButton: {
    backgroundColor: Colors.light.primary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
    width: '90%',
  },
  searchMedicineButtonDisabled: {
    opacity: 0.7,
  },
  searchMedicineText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginRight: 8,
    textAlign: 'center',
  },
  searchMedicineIcon: {
    marginLeft: 4,
  },
  retakeButton: {
    paddingVertical: 14,   // same height as searchMedicineButton
    paddingHorizontal: 24,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: Colors.light.primary,
    width: '90%',
    alignItems: 'center',
  },
  retakeButtonText: {
    color: Colors.light.primary,
    fontSize: 15,
    fontWeight: '500',
  },

  // ── Modal Styles ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  confidenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.primary,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
    marginBottom: 14,
    gap: 6,
  },
  confidenceText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  correctionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  correctionBox: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 10,
  },
  correctionBoxRight: {
    borderWidth: 1.5,
    borderColor: Colors.light.primary,
    backgroundColor: '#f0faf9',
  },
  correctionLabel: {
    fontSize: 10,
    color: '#999',
    textTransform: 'uppercase',
    fontWeight: '600',
    marginBottom: 4,
  },
  correctionValue: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
  },
  medicineCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    padding: 16,
    marginBottom: 20,
    backgroundColor: '#fafafa',
  },
  medicineName: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.light.primary,
    marginBottom: 12,
  },
  medicineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  medicineRowLabel: {
    fontSize: 13,
    color: '#888',
    fontWeight: '500',
    width: 110,
  },
  medicineRowValue: {
    fontSize: 13,
    color: '#333',
    flex: 1,
    fontWeight: '400',
    textAlign: 'right',
  },
  notFoundContainer: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  notFoundSub: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    lineHeight: 22,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  modalActionBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.light.primary,
  },
  modalActionBtnPrimary: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  modalActionBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.primary,
  },
});