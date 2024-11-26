import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions, Platform, SafeAreaView } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";

const { width } = Dimensions.get("window");
const isIOS = Platform.OS === "ios";

// Scale factors based on screen size
const scale = width / 375; // Using iPhone 8 as base width
const normalize = (size) => Math.round(scale * size);

export default function ProfileMain() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[styles.container, !isIOS && { paddingTop: normalize(25) }]}
      >
        <Option
          icon={<MaterialIcons name="shopping-bag" size={normalize(27)} color="#2fd0a4" />}
          text="Orders"
          onPress={() => router.push("/profile_screens/Orders")}
        />
        <Option
          icon={<MaterialIcons name="bookmark" size={normalize(28)} color="#2fd0a4" />}
          text="Saved for Later"
          onPress={() => router.push("/profile_screens/SavedForLater")}
        />
        <Option
          icon={<FontAwesome name="file-text" size={normalize(24)} color="#2fd0a4" />}
          text="Prescriptions"
          onPress={() => router.push("/profile_screens/Prescriptions")}
        />
        <Option
          icon={<MaterialIcons name="notifications" size={normalize(29)} color="#2fd0a4" />}
          text="Notifications"
          onPress={() => router.push("/profile_screens/Notifications")}
        />
        <Option
          icon={<MaterialCommunityIcons name="wallet" size={normalize(27)} color="#2fd0a4" />}
          text="Wallet"
          onPress={() => router.push("/profile_screens/Wallet")}
        />
        <Option
          icon={<MaterialIcons name="headset-mic" size={normalize(26)} color="#2fd0a4" />}
          text="Need Help"
          onPress={() => router.push("/profile_screens/NeedHelp")}
        />
        <Option
          icon={<FontAwesome name="map-marker" size={normalize(29)} color="#2fd0a4" />}
          text="Manage Address"
          onPress={() => router.push("/profile_screens/ManageAddress")}
        />
        <Option
          icon={<MaterialIcons name="account-balance" size={normalize(27)} color="#2fd0a4" />}
          text="Set Refund Preferences"
          onPress={() => router.push("/profile_screens/SetRefund")}
        />
        <Option
          icon={<FontAwesome name="gift" size={normalize(27)} color="#2fd0a4" />}
          text="Refer and Earn"
          onPress={() => router.push("/profile_screens/ReferAndEarn")}
        />
        <Option
          icon={<FontAwesome name="file-text-o" size={normalize(24)} color="#2fd0a4" />}
          text="Legal"
          onPress={() => router.push("/profile_screens/Legal")}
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
          <TouchableOpacity>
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
      style={[styles.option, !isIOS && { paddingVertical: normalize(18) }]}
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
    backgroundColor: "#fff",
  },
  container: {
    backgroundColor: "#fff",
    flexGrow: 1,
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
    minHeight: normalize(60),
  },
  optionContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconContainer: {
    width: normalize(32),
    alignItems: "center",
    justifyContent: "center",
  },
  optionText: {
    fontSize: normalize(16),
    color: "#646b70",
    marginLeft: normalize(12),
    flex: 1,
  },
  logoutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: normalize(20),
    paddingHorizontal: normalize(20),
    marginTop: "auto",
    backgroundColor: "#FAFAFA",
  },
  logoutText: {
    color: "#b4b4b4",
    fontSize: normalize(16),
  },
  versionText: {
    color: "#b4b4b4",
    fontSize: normalize(12),
  },
  extraSpace: {
    height: normalize(10),
  },
});
