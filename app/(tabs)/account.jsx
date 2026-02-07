import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
  SafeAreaView,
  ScrollView,
  Alert
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "@/config/FirebaseConfig";
import { useAuth } from "../../contexts/AuthContext";

const { width } = Dimensions.get("window");
const isIOS = Platform.OS === "ios";

// Scale factors based on screen size
const scale = width / 375; // Using iPhone 8 as base width
const normalize = (size) => Math.round(scale * size);

export default function ProfileMain() {
  const router = useRouter();
  const [mobile, setMobile] = useState('');
  const { currentUser, signOutUser } = useAuth();
  const [name, setName] = useState('');

  useEffect(() => {
    const fetchUserData = async () => {
      if (currentUser) {
        const docRef = doc(db, "Users", currentUser.uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const userData = docSnap.data();
          setMobile(userData.mobile || '');
          setName(userData.name || 'User');
        } else {
          console.log("No such document!");
        }
      } else {
        // Fallback for demo purposes
        const docRef = doc(db, "Users", "1");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setMobile(docSnap.data().mobile || '');
        }
      }
    };

    fetchUserData();
  }, [currentUser]);

  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Logout",
          onPress: async () => {
            const success = await signOutUser();
            if (success) {
              router.replace('/auth/login');
            }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, Platform.OS === 'android' && { paddingTop: normalize(20) }]}>
      {/* Name Field Section */}
      <View style={[styles.header, Platform.OS === 'android' && styles.androidHeader]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%" }}>
          <View>
            <Text style={styles.headerName}>{name || 'Name Field'}</Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ width: normalize(7), height: normalize(7), borderRadius: normalize(5), backgroundColor: "#2fd0a4", marginRight: normalize(8), marginTop: normalize(5) }}></View>
              <Text style={styles.headerMobile}>{mobile}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={() => router.navigate("/profile_screens/Edit")}>
            <Text style={styles.headerEdit}>Edit</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Options List */}
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: 0 }, // Removed extra space above orders
        ]}
      >
        <Option
          icon={<MaterialIcons name="shopping-bag" size={normalize(27)} color="#2fd0a4" />}
          text="Orders"
          onPress={() => router.navigate("/profile_screens/Orders")}
        />
        <Option
          icon={<MaterialIcons name="bookmark" size={normalize(28)} color="#2fd0a4" />}
          text="Saved for Later"
          onPress={() => router.navigate("/profile_screens/SavedForLater")}
        />
        <Option
          icon={<FontAwesome name="file-text" size={normalize(24)} color="#2fd0a4" />}
          text="Prescriptions"
          onPress={() => router.navigate("/profile_screens/Prescriptions")}
        />
        <Option
          icon={<MaterialIcons name="notifications" size={normalize(29)} color="#2fd0a4" />}
          text="Notifications"
          onPress={() => router.navigate("/profile_screens/Notifications")}
        />
        <Option
          icon={<MaterialCommunityIcons name="wallet" size={normalize(27)} color="#2fd0a4" />}
          text="Wallet"
          onPress={() => router.navigate("/profile_screens/Wallet")}
        />
        <Option
          icon={<MaterialIcons name="headset-mic" size={normalize(26)} color="#2fd0a4" />}
          text="Need Help"
          onPress={() => router.navigate("/profile_screens/NeedHelp")}
        />
        <Option
          icon={<FontAwesome name="map-marker" size={normalize(29)} color="#2fd0a4" />}
          text="Manage Address"
          onPress={() => router.navigate("/profile_screens/ManageAddress")}
        />
        <Option
          icon={<MaterialIcons name="account-balance" size={normalize(27)} color="#2fd0a4" />}
          text="Set Refund Preferences"
          onPress={() => router.navigate("/profile_screens/SetRefund")}
        />
        <Option
          icon={<FontAwesome name="gift" size={normalize(27)} color="#2fd0a4" />}
          text="Refer and Earn"
          onPress={() => router.navigate("/profile_screens/ReferAndEarn")}
        />
        <Option
          icon={<FontAwesome name="file-text-o" size={normalize(24)} color="#2fd0a4" />}
          text="Legal"
          onPress={() => router.navigate("/profile_screens/Legal")}
        />
        <Option
          icon={
            <View style={{ flexDirection: "row" }}>
              <MaterialIcons name="person" size={normalize(29)} color="#2fd0a4" />
              <MaterialIcons
                name="close"
                size={normalize(20)}
                color="#fc7f7b"
                style={{ position: "absolute", right: -4, bottom: -4 }}
              />
            </View>
          }
          text="Delete Profile"
          showArrow={false}
        />

        {/* Log Out Row */}
        <View style={styles.logoutRow}>
          <TouchableOpacity onPress={handleLogout}>
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>
          <Text style={styles.versionText}>v 1.00.0</Text>
        </View>
        <View style={styles.extraSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Option({ icon, text, showArrow = true, onPress }) {
  return (
    <TouchableOpacity
      style={[styles.option, { paddingVertical: normalize(18) }]}
      activeOpacity={0.7}
      onPress={onPress}
    >
      <View style={styles.optionContent}>
        <View style={styles.iconContainer}>{icon}</View>
        <Text style={styles.optionText}>{text}</Text>
      </View>
      {showArrow && (
        <MaterialIcons name="keyboard-arrow-right" size={normalize(24)} color="#646b70" />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#fff"
  },
  container: {
    backgroundColor: "#fff",
    flexGrow: 1
  },
  header: {
    flexDirection: "column",
    alignItems: "flex-start",
    paddingHorizontal: normalize(20),
    paddingVertical: normalize(15),
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    backgroundColor: "#fff"
  },
  androidHeader: {
    paddingTop: normalize(25),
    marginTop: normalize(10)
  },
  headerName: {
    fontSize: normalize(18),
    fontWeight: Platform.OS === 'android' ? '500' : '600',
    color: "#333"
  },
  headerMobile: {
    fontSize: normalize(16),
    color: "#333",
    fontWeight: Platform.OS === 'android' ? '400' : 'normal',
    marginTop: normalize(5)
  },
  headerEdit: {
    fontSize: normalize(16),
    color: "#646b70",
    fontWeight: Platform.OS === 'android' ? '400' : 'normal',
    marginTop: normalize(10),
    alignSelf: 'center'
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: normalize(15),
    paddingHorizontal: normalize(20),
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    backgroundColor: "#ffffff",
    minHeight: normalize(60)
  },
  optionContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1
  },
  iconContainer: {
    width: normalize(32),
    alignItems: "center",
    justifyContent: "center"
  },
  optionText: {
    fontSize: normalize(16),
    color: "#646b70",
    fontWeight: Platform.OS === 'android' ? '400' : 'normal',
    marginLeft: normalize(12),
    flex: 1
  },
  logoutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: normalize(20),
    paddingHorizontal: normalize(20),
    marginTop: "auto",
    backgroundColor: "#FAFAFA"
  },
  logoutText: {
    color: "#b4b4b4",
    fontSize: normalize(16),
    fontWeight: Platform.OS === 'android' ? '500' : '600'
  },
  versionText: {
    color: "#b4b4b4",
    fontSize: normalize(12),
    fontWeight: Platform.OS === 'android' ? '500' : '600',
    flexShrink: 0,
    minWidth: normalize(60)
  },
  extraSpace: {
    height: normalize(10)
  }
});
