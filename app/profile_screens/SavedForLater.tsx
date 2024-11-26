import React from "react";
import { View, Text, StyleSheet } from "react-native";

export default function SavedForLater() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>This is the Saved for Later screen</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  text: {
    fontSize: 18,
  },
});
