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
  Alert,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useNavigation } from "@react-navigation/native";
import auth from '@react-native-firebase/auth';

const { height } = Dimensions.get("screen");

const account = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [errorText, setErrorText] = useState({ phoneNumber: "", otp: "" });
  const [showError, setShowError] = useState({ phoneNumber: false, otp: false });
  const [inputBorderColor, setInputBorderColor] = useState({
    phoneNumber: "#1D9C93",
    otp: "#1D9C93",
  });
  const [confirmData, setConfirmData] = useState(null);

  const navigation = useNavigation();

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
    }
  };

  const handleOtpChange = (text) => {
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
  };

  const handleSendOtp = async () => {
    const phoneRegex = /^[0-9]{10}$/;
    if (phoneRegex.test(phoneNumber)) {
      try {
        const fullPhoneNumber = `+91${phoneNumber}`;
        const response = await auth().signInWithPhoneNumber(fullPhoneNumber);
        setConfirmData(response);
        Alert.alert("OTP Sent", "OTP is on your way. Please verify it.");
      } catch (err) {
        console.error(err);
        Alert.alert("Error", "Failed to send OTP. Please try again.");
      }
    } else {
      setErrorText({ phoneNumber: "Please enter a valid phone number" });
      setShowError({ phoneNumber: true });
      setInputBorderColor({ phoneNumber: "red" });
    }
  };

  const handleVerifyOtp = async () => {
    const otpRegex = /^[0-9]{6}$/;
    if (otpRegex.test(otp)) {
      try {
        await confirmData.confirm(otp);
        Alert.alert("Success", "OTP verified", [
          {
            text: "OK",
            onPress: () => navigation.navigate("accountMain"),
          },
        ]);
        setOtp("");
      } catch (err) {
        console.error(err);
        setErrorText({ otp: "Invalid OTP" });
        setShowError({ otp: true });
        setInputBorderColor({ otp: "red" });
      }
    } else {
      setErrorText({ otp: "Please enter a valid OTP" });
      setShowError({ otp: true });
      setInputBorderColor({ otp: "red" });
    }
  };

  useFocusEffect(
    useCallback(() => {
      setModalVisible(true);
      return () => setModalVisible(false);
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
              <View style={styles.loginSection}>
                <Text style={styles.loginTitle}>Sign Up or Login</Text>
                <View
                  style={[
                    styles.inputContainer,
                    { borderColor: inputBorderColor.phoneNumber },
                  ]}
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
                  <Text style={styles.errorText}>{errorText.phoneNumber}</Text>
                )}
                <TouchableOpacity onPress={handleSendOtp}>
                  <View style={styles.getOtpButton}>
                    <Text style={styles.sendOtpText}>Get OTP</Text>
                  </View>
                </TouchableOpacity>

                <View style={{ marginTop: 20 }}>
                  <View
                    style={[
                      styles.inputContainer,
                      { borderColor: inputBorderColor.otp },
                    ]}
                  >
                    <Text style={styles.countryCode}>OTP</Text>
                    <TextInput
                      placeholder="Verify OTP"
                      keyboardType="phone-pad"
                      style={styles.phoneInput}
                      placeholderTextColor="#D3D3D3"
                      value={otp}
                      onChangeText={handleOtpChange}
                    />
                  </View>
                  {showError.otp && (
                    <Text style={styles.errorText}>{errorText.otp}</Text>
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
              </View>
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
    height: height * 0.95,
    backgroundColor: "#f7f7f7",
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
    overflow: "hidden",
  },
  promoSection: {
    padding: 13.2,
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
    top: 10,
    right: 10,
    padding: 5,
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 20,
  },
  skipText: {
    color: "white",
    fontSize: 12,
    fontWeight: "bold",
    marginLeft: 2,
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
    backgroundColor: "#1D9C93",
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

export default account;
