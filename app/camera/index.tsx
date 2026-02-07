import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Image, StatusBar, Platform, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useNavigation } from 'expo-router';
import { AntDesign, Ionicons, MaterialIcons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Colors } from '@/constants/Colors';
import BackButton from '@/components/BackButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 375;
const normalize = (size: number) => Math.round(size * scale);

const isIOS = Platform.OS === 'ios';

export default function CameraScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [photoUsed, setPhotoUsed] = useState<boolean>(false);
  const router = useRouter();
  const navigation = useNavigation();

  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
    })();
  }, []);

  const handleTakePhoto = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImage(result.assets[0].uri);
        console.log('Photo taken:', result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo');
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
        aspect: [4, 3],
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImage(result.assets[0].uri);
        console.log('Selected image:', result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image from gallery');
    }
  };

  const handleUsePhoto = () => {
    if (image) {
      setPhotoUsed(true);
      Alert.alert(
        'Photo Selected',
        'Photo has been successfully selected and will be processed.',
        [
          {
            text: 'OK',
            onPress: () => {
              console.log('Photo confirmed for use:', image);
            }
          }
        ]
      );
    }
  };

  const handleTakeAgain = () => {
    setImage(null);
    setPhotoUsed(false);
  };

  const handleCrossIcon = () => {
    if (photoUsed) {
      setPhotoUsed(false);
    } else {
      router.back();
    }
  };

  const handleBackFromPreview = () => {
    setImage(null);
  };

  const goBack = () => {
    router.back();
  };

  const handleBackPress = () => {
    if (image && !photoUsed) {
      handleBackFromPreview();
    } else {
      goBack();
    }
  };

  useEffect(() => {
    navigation.setOptions({
      headerTitle: 'Camera',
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
      headerLeft: () => (
        <BackButton
          customStyle={{ marginLeft: 0, paddingHorizontal: 0 }}
          onPress={handleBackPress}
        />
      ),
      headerLeftContainerStyle: {
        paddingLeft: 15,
      },
    });
  }, [navigation, image, photoUsed]);

  if (hasPermission === null) {
    return (
      <SafeAreaView style={styles.safeArea}>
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
      <SafeAreaView style={styles.safeArea}>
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
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />



      <View style={styles.cameraContainer}>
        {photoUsed ? (
          <View style={styles.photoUsedContainer}>
            <View style={styles.photoUsedHeader}>
              <TouchableOpacity style={styles.homeButton} onPress={handleCrossIcon}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.photoUsedTitle}>Photo Captured</Text>
              <View style={styles.placeholder} />
            </View>

            <View style={styles.photoDisplayArea}>
              <Image source={{ uri: image || '' }} style={styles.usedPhotoImage} />
            </View>

            <View style={styles.photoUsedActions}>
              <TouchableOpacity style={styles.searchMedicineButton}>
                <Text style={styles.searchMedicineText}>Search Medicine</Text>
                {isIOS ? (
                  <Ionicons name="search" size={20} color="#fff" style={styles.searchMedicineIcon} />
                ) : (
                  <MaterialCommunityIcons name="magnify" size={20} color="#fff" style={styles.searchMedicineIcon} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : image ? (
          <View style={styles.previewContainer}>
            <Image source={{ uri: image }} style={styles.previewImage} />
            <View style={styles.previewControls}>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleTakeAgain}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmButton} onPress={handleUsePhoto}>
                <Text style={styles.buttonText}>Use Photo</Text>
                {isIOS ? (
                  <Ionicons name="checkmark-circle" size={22} color="#fff" style={styles.buttonIcon} />
                ) : (
                  <MaterialCommunityIcons name="check-circle-outline" size={22} color="#fff" style={styles.buttonIcon} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.optionsWrapper}>
            <View style={styles.cameraPlaceholder}>
              {isIOS ? (
                <Ionicons name="camera" size={70} color={Colors.light.primary} />
              ) : (
                <MaterialCommunityIcons name="camera-outline" size={70} color={Colors.light.primary} />
              )}
              <Text style={styles.placeholderText}>Ready to Capture</Text>
            </View>
            <View style={styles.optionsContainer}>
              <TouchableOpacity
                style={styles.option}
                onPress={handleTakePhoto}
              >
                {isIOS ? (
                  <Ionicons name="camera" size={24} color="#fff" style={styles.optionIcon} />
                ) : (
                  <MaterialCommunityIcons name="camera" size={24} color="#fff" style={styles.optionIcon} />
                )}
                <Text style={styles.optionText}>Take Photo</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.option}
                onPress={handleChooseFromGallery}
              >
                {isIOS ? (
                  <Ionicons name="images" size={24} color="#fff" style={styles.optionIcon} />
                ) : (
                  <MaterialCommunityIcons name="image-multiple" size={24} color="#fff" style={styles.optionIcon} />
                )}
                <Text style={styles.optionText}>Choose Gallery</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff'
  },

  loadingContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  loadingText: {
    color: Colors.light.text,
    fontSize: 18,
    textAlign: 'center',
    marginTop: 20,
    fontWeight: Platform.OS === 'android' ? '400' : '500'
  },
  noAccessText: {
    color: Colors.light.text,
    fontSize: 22,
    textAlign: 'center',
    marginTop: 20,
    fontWeight: Platform.OS === 'android' ? '600' : 'bold'
  },
  subText: {
    color: Colors.light.text,
    opacity: 0.7,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 30
  },
  cameraContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff'
  },
  optionsWrapper: {
    flex: 1,
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  cameraPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  placeholderText: {
    color: '#666',
    fontSize: normalize(14),
    marginTop: 16,
    textAlign: 'center',
    fontWeight: Platform.OS === 'android' ? '400' : 'normal'
  },
  optionsContainer: {
    width: '100%',
    padding: 20,
    paddingBottom: 30,
    flexDirection: 'row',
    justifyContent: 'space-around'
  },
  option: {
    backgroundColor: Colors.light.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    width: '45%',
    flexDirection: 'row',
    justifyContent: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    minHeight: 56
  },
  optionIcon: {
    marginRight: 6
  },
  optionText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: Platform.OS === 'android' ? '500' : '600',
    textAlign: 'center',
    flexShrink: 0
  },
  button: {
    backgroundColor: Colors.light.primary,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    width: '80%',
    maxWidth: 300,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: Platform.OS === 'android' ? '500' : '600',
    textAlign: 'center'
  },
  buttonIcon: {
    marginLeft: 8
  },
  previewContainer: {
    flex: 1,
    width: '100%',
    alignItems: 'center'
  },
  previewImage: {
    width: '100%',
    height: '80%'
  },
  previewControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    width: '100%',
    position: 'absolute',
    bottom: 30
  },
  confirmButton: {
    backgroundColor: Colors.light.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  photoUsedContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: '#ffffff'
  },
  photoUsedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: Colors.light.primary
  },
  homeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  photoUsedTitle: {
    fontSize: 18,
    fontWeight: Platform.OS === 'android' ? '500' : '600',
    color: '#fff',
    flex: 1,
    textAlign: 'center'
  },
  placeholder: {
    width: 40
  },
  photoDisplayArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  usedPhotoImage: {
    width: '100%',
    height: '80%',
    borderRadius: 12,
    resizeMode: 'cover'
  },
  photoUsedActions: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0'
  },
  searchMedicineButton: {
    backgroundColor: Colors.light.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchMedicineText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: Platform.OS === 'android' ? '500' : '600',
    marginRight: 8,
    textAlign: 'center'
  },
  searchMedicineIcon: {
    marginLeft: 4,
  },
});