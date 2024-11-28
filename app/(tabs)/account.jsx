import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Dimensions,
  Platform,
  ScrollView,
  Alert,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useRouter } from "expo-router";
import { Colors } from "../../constants/Colors";

const { height } = Dimensions.get("screen");

const Account = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [errorText, setErrorText] = useState({ phoneNumber: "", otp: "" });
  const [showError, setShowError] = useState({ phoneNumber: false, otp: false });
  const [inputBorderColor, setInputBorderColor] = useState({
    phoneNumber: "#1D9C93",
    otp: "#1D9C93",
  });
  const [isPhoneNumberValid, setIsPhoneNumberValid] = useState(false); // Added to track phone number validity

  const router = useRouter();

  const handlePhoneNumberChange = (text) => {
    const regex = /^[0-9]{0,10}$/;
    if (regex.test(text)) {
      setPhoneNumber(text);
      setErrorText((prevState) => ({ ...prevState, phoneNumber: "" }));
      setShowError((prevState) => ({ ...prevState, phoneNumber: false }));
      setInputBorderColor((prevState) => ({
        ...prevState,
        phoneNumber: "#1D9C93",
      }));
      setIsPhoneNumberValid(true); // Set phone number as valid
    } else {
      setIsPhoneNumberValid(false); // Set phone number as invalid
    }
  };

  const handleOtpChange = (text) => {
    if (isPhoneNumberValid) { // Check if phone number is valid before allowing OTP input
      const regex = /^[0-9]{0,6}$/;
      if (regex.test(text)) {
        setOtp(text);
        setErrorText((prevState) => ({ ...prevState, otp: "" }));
        setShowError((prevState) => ({ ...prevState, otp: false }));
        setInputBorderColor((prevState) => ({
          ...prevState,
          otp: "#1D9C93",
        }));
      }
    } else {
      Alert.alert("Error", "Please enter a valid phone number first.");
    }
  };

  const handleSendOtp = () => {
    const phoneRegex = /^[0-9]{10}$/;
    if (phoneRegex.test(phoneNumber)) {
      setErrorText({ phoneNumber: "" });
      setShowError({ phoneNumber: false });
      setInputBorderColor({ phoneNumber: "#1D9C93" });
      console.log("OTP sent to:", phoneNumber);
      setIsPhoneNumberValid(true); // Set phone number as valid after sending OTP
    } else {
      setErrorText({ phoneNumber: "Please enter a valid phone number" });
      setShowError({ phoneNumber: true });
      setInputBorderColor({ phoneNumber: "red" });
      setIsPhoneNumberValid(false); // Set phone number as invalid
    }
  };

  const handleVerifyOtp = () => {
    const otpRegex = /^[0-9]{6}$/;
    if (otpRegex.test(otp)) {
      setErrorText({ otp: "" });
      setShowError({ otp: false });
      setInputBorderColor({ otp: "#1D9C93" });
      setOtp("");
      setPhoneNumber("");
      console.log("OTP verified successfully");
    } else {
      setErrorText({ otp: "Please enter a valid OTP" });
      setShowError({ otp: true });
      setInputBorderColor({ otp: "red" });
    }
  };

  useFocusEffect(
    useCallback(() => {
      setModalVisible(true); // Show modal when Account tab is focused
      // Reset all functionalities when the Account tab is refocused
      setPhoneNumber("");
      setOtp("");
      setErrorText({ phoneNumber: "", otp: "" });
      setShowError({ phoneNumber: false, otp: false });
      setInputBorderColor({ phoneNumber: "#1D9C93", otp: "#1D9C93" });
      setIsPhoneNumberValid(false);
      return () => setModalVisible(false); // Cleanup when navigating away
    }, [])
  );

  return (
    <View style={{ flex: 1 }}>
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
              <View
                style={[styles.promoSection, { backgroundColor: Colors.light.primary }]}
              >
                <Text style={styles.promoTitle}>Welcome Extra Savings!</Text>
                <Text style={styles.promoSubtitle}>
                  Flat 24% OFF on medicines and healthcare products*
                </Text>
                <Text style={styles.promoSubtitle}>
                  EXTRA 5% PharmEasy Credits
                </Text>
                <View style={styles.codeSection}>
                  <Text style={styles.promoCode}>CODE: 24NEW</Text>
                  <TouchableOpacity style={styles.orderButton}>
                    <Text style={styles.orderButtonText}>Order Now</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.terms}>
                  *T&C | Offer applicable on selected healthcare products
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.skipButton, { padding: Platform.OS === 'android' ? 4 : 5, borderRadius: 25, width: Platform.OS === 'android' ? "12%" : "11%" }]}
                onPress={() => {
                  setModalVisible(false); // Close modal
                  router.push("/home"); // Navigate to the home screen
                }}
              >
                <Text style={styles.skipText}>Skip</Text>
              </TouchableOpacity>

              <ScrollView style={styles.loginSection}>
                <Text style={styles.loginTitle}>Sign Up or Login</Text>
                <View
                  style={[styles.inputContainer, { borderColor: inputBorderColor.phoneNumber }]}
                >
                  <Text style={styles.countryCode}>+91</Text>
                  <TextInput
                    placeholder="Enter your phone number"
                    keyboardType="phone-pad"
                    style={styles.phoneInput}
                    placeholderTextColor="#D3D3D3"
                    value={phoneNumber}
                    onChangeText={handlePhoneNumberChange}
                  />
                </View>
                {showError.phoneNumber && (
                  <Text style={[styles.errorText, { marginBottom: 10 }]}>
                    {errorText.phoneNumber}
                  </Text>
                )}
                <TouchableOpacity onPress={handleSendOtp}>
                  <View style={styles.getOtpButton}>
                    <Text style={styles.sendOtpText}>Get OTP</Text>
                  </View>
                </TouchableOpacity>

                <View style={{ marginTop: 20 }}>
                  <View
                    style={[styles.inputContainer, { borderColor: inputBorderColor.otp }]}
                  >
                    <Text style={styles.countryCode}>OTP</Text>
                    <TextInput
                      placeholder="Verify OTP"
                      keyboardType="phone-pad"
                      style={styles.phoneInput}
                      placeholderTextColor="#D3D3D3"
                      value={otp}
                      onChangeText={handleOtpChange}
                      editable={isPhoneNumberValid} // Make OTP input editable only if phone number is valid
                    />
                  </View>
                  {showError.otp && (
                    <Text style={[styles.errorText, { marginBottom: 10 }]}>
                      {errorText.otp}
                    </Text>
                  )}
                  <TouchableOpacity onPress={handleVerifyOtp}>
                    <View style={styles.getOtpButton}>
                      <Text style={styles.sendOtpText}>Verify OTP</Text>
                    </View>
                  </TouchableOpacity>
                </View>

                <Text style={{ marginTop: 15 }}>
                  By continuing, you agree to the{" "}
                  <Text style={styles.linkText}>Terms & Conditions</Text> and{" "}
                  <Text style={styles.linkText}>Privacy Policy</Text>.
                </Text>
              </ScrollView>
            </KeyboardAvoidingView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContainer: {
    height: Platform.OS === 'android' ? height * 0.85 : height * 0.95,
    backgroundColor: "#f7f7f7",
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
    overflow: "hidden",
  },
  promoSection: {
    padding: Platform.OS === 'android' ? 10 : 13.2,
    alignItems: "center",
  },
  promoTitle: {
    fontSize: 20,
    color: "white",
    fontWeight: "bold",
  },
  promoSubtitle: {
    fontSize: 16,
    color: "white",
    marginTop: 5,
    textAlign: "center",
  },
  codeSection: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
  },
  promoCode: {
    fontSize: 16,
    color: "white",
    fontWeight: "bold",
    marginRight: 10,
  },
  orderButton: {
    backgroundColor: "white",
    padding: 10,
    borderRadius: 5,
  },
  orderButtonText: {
    color: "#0eb18f",
    fontWeight: "bold",
  },
  terms: {
    color: "white",
    fontSize: 12,
    marginTop: 10,
  },
  skipButton: {
    position: "absolute",
    top: 15,
    right: 10,
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 20,
  },
  skipText: {
    color: "white",
    fontSize: 12,
    fontWeight: "bold",
    marginLeft: Platform.OS === 'android' ? 6 : 4.9,
  },
  loginSection: {
    padding: 20,
  },
  loginTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 20,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 5,
    marginBottom: 20,
    paddingHorizontal: 10,
    backgroundColor: "#f9f9f9",
  },
  countryCode: {
    fontSize: 16,
    marginRight: 10,
    color: "#687076",
    fontWeight: "bold",
  },
  phoneInput: {
    flex: 1,
    fontSize: 16,
    padding: 10,
    height: 50,
    color: "#687076",
    fontWeight: "bold",
  },
  getOtpButton: {
    backgroundColor: Colors.light.primary,
    padding: 15,
    borderRadius: 5,
    alignItems: "center",
  },
  sendOtpText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  linkText: {
    color: "#1D9C93",
  },
  errorText: {
    color: "red",
    fontSize: 12,
    marginTop: -10,
  },
});

export default Account;
