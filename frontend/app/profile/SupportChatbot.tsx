import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Dimensions,
  ScrollView,
  Keyboard,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useNavigation } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay
} from "react-native-reanimated";
import Markdown from 'react-native-markdown-display';

import BackButton from "@/components/BackButton";
import { useAuth } from "../../contexts/AuthContext";
import { Colors } from "../../constants/Colors";
import { useChatStore, Message, ChatHistory } from "../../store/chatStore";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const API_URL = process.env.EXPO_PUBLIC_API_URL || "https://quickmeds-l0dz.onrender.com";

const APP_ROUTES = {
  Camera: "/camera",
  Search: "/search",
  Cart: "/cart",
  Home: "/(tabs)/home",
  Profile: "/(tabs)/account",
  Orders: "/profile/OrderHistory",
  ManageAddress: "/profile/ManageAddress",
  EditProfile: "/profile/EditProfile",
  Wallet: "/profile/Wallet",
  Notifications: "/profile/Notifications",
  Prescriptions: "/profile/Prescriptions",
  ReferAndEarn: "/profile/ReferAndEarn",
  SavedForLater: "/profile/SavedItems",
  SetRefund: "/profile/RefundSettings",
  Legal: "/profile/Legal",
};

// Reanimated dot for the typing indicator
const TypingDot = ({ delay }: { delay: number }) => {
  const opacity = useSharedValue(0.3);
  const scale = useSharedValue(0.7);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 400 }),
          withTiming(0.3, { duration: 400 })
        ),
        -1,
        true
      )
    );
    scale.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1.2, { duration: 400 }),
          withTiming(0.7, { duration: 400 })
        ),
        -1,
        true
      )
    );
  }, [delay]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }]
  }));

  return <Animated.View style={[styles.typingDot, animatedStyle]} />;
};

const TypingIndicator = () => (
  <View style={styles.assistantLayout}>
    <LinearGradient
      colors={["#1D9C93", "#2fd0a4"]}
      style={styles.assistantAvatar}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <Ionicons name="medical" size={14} color="#ffffff" />
    </LinearGradient>
    <View style={styles.typingBubble}>
      <TypingDot delay={0} />
      <TypingDot delay={180} />
      <TypingDot delay={360} />
    </View>
  </View>
);

export default function NeedHelp() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();

  const { messages, setMessages, chatHistory, setChatHistory, hasStarted, setHasStarted } = useChatStore();
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const flatListRef = useRef<FlatList>(null);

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

  useEffect(() => {
    navigation.setOptions({
      headerTitle: "Need Help",
      headerTitleAlign: "center",
      headerShown: true,
      headerTransparent: false,
      headerBlurEffect: "none",
      headerStyle: {
        backgroundColor: "#ffffff",
        ...(Platform.OS === "ios" && {
          shadowColor: "transparent",
          shadowOpacity: 0,
          elevation: 0
        })
      },
      headerTitleStyle: {
        color: "#1D9C93",
        fontWeight: "600",
        fontSize: 18
      },
      headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
      
    });
  }, [navigation]);

  const scrollToBottom = () => {
    if (flatListRef.current) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  useEffect(() => {
    if (hasStarted) scrollToBottom();
  }, [messages, isLoading, hasStarted]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading || !currentUser) return;
    const trimmedText = text.trim();

    setHasStarted(true);
    const userMsgId = Date.now().toString();
    const userMessage: Message = {
      id: userMsgId,
      role: "user",
      content: trimmedText,
      timestamp: new Date()
    };
    setMessages((prev) => [...prev, userMessage]);
    setInputText("");
    setIsLoading(true);

    const historyToSend = [...chatHistory];

    try {
      const response = await fetch(`${API_URL}/help-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmedText,
          history: historyToSend,
          userId: currentUser.uid,
          routes: APP_ROUTES
        })
      });

      const data = await response.json();

      if (response.ok && data.reply) {
        const assistantMsgId = (Date.now() + 1).toString();
        const assistantMessage: Message = {
          id: assistantMsgId,
          role: "assistant",
          content: data.reply,
          timestamp: new Date()
        };
        setMessages((prev) => [...prev, assistantMessage]);
        setChatHistory((prev) => [
          ...prev,
          { role: "user", parts: [{ text: trimmedText }] },
          { role: "model", parts: [{ text: data.reply }] }
        ]);
      } else {
        throw new Error(data.error || "Failed to fetch AI reply");
      }
    } catch (error) {
      console.error("[Chat API Error]:", error);
      const errorMsgId = (Date.now() + 1).toString();
      const errorMessage: Message = {
        id: errorMsgId,
        role: "assistant",
        content: "Sorry, I couldn't connect to the assistant. Please check your connection and try again.",
        timestamp: new Date()
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      scrollToBottom();
    }
  };

  const formatTime = (date: Date) => {
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  };

  if (!currentUser) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1D9C93" />
          <Text style={styles.loadingText}>Loading support system...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const suggestionChips = [
    { text: "Track order", icon: "cube-outline" },
    { text: "Scanner help", icon: "scan-outline" },
    { text: "Find a generic", icon: "search-outline" },
    { text: "App features", icon: "apps-outline" }
  ];

  return (
    // ✅ Use only "left" and "right" edges — bottom is handled by paddingBottom on the input bar
    <SafeAreaView style={styles.safeArea} edges={["left", "right"]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        {!hasStarted ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.welcomeContainer}>
              <View style={styles.welcomeHeaderContainer}>
                <LinearGradient
                  colors={["#1D9C93", "#2fd0a4"]}
                  style={styles.logoGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <MaterialCommunityIcons name="robot-outline" size={Platform.OS === 'android' ? 36 : 46} color="#ffffff" />
                </LinearGradient>
                <Text style={styles.welcomeHeading}>How can I help you?</Text>
                <Text style={styles.welcomeSubheading}>
                  Ask me anything about your QuickMeds orders, prescriptions, or app features.
                </Text>
              </View>

              <View style={styles.disclaimerCard}>
                <Ionicons name="medical" size={18} color="#1D9C93" style={{ marginTop: 2, marginRight: 10 }} />
                <View style={styles.disclaimerTextWrapper}>
                  <Text style={styles.disclaimerHeading}>Medical Disclaimer</Text>
                  <Text style={styles.disclaimerText}>
                    For medical emergencies, please call 112 immediately. This AI assistant does not replace a doctor.
                  </Text>
                </View>
              </View>

              <View style={styles.suggestionsGrid}>
                {suggestionChips.map((chip, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.suggestionChip}
                    onPress={() => sendMessage(chip.text)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name={chip.icon as any} size={20} color="#1D9C93" style={styles.chipIcon} />
                    <Text style={styles.suggestionText}>{chip.text}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>
        ) : (
          <FlatList
            style={{ flex: 1 }}
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messageListContent}
            onContentSizeChange={scrollToBottom}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const isUser = item.role === "user";

              if (isUser) {
                return (
                  <View style={styles.userLayout}>
                    <View style={styles.userBubble}>
                      <Text style={styles.userText}>{item.content}</Text>
                    </View>
                    <Text style={styles.userTimestamp}>{formatTime(item.timestamp)}</Text>
                  </View>
                );
              }

              return (
                <View style={styles.assistantLayout}>
                  <LinearGradient
                    colors={["#1D9C93", "#2fd0a4"]}
                    style={styles.assistantAvatar}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <Ionicons name="medical" size={14} color="#ffffff" />
                  </LinearGradient>
                  <View style={styles.assistantContent}>
                    <Markdown
                      style={markdownStyles}
                      onLinkPress={(url) => {
                        router.push(url as any);
                        return false;
                      }}
                    >
                      {item.content}
                    </Markdown>
                    <Text style={styles.assistantTimestamp}>{formatTime(item.timestamp)}</Text>
                  </View>
                </View>
              );
            }}
            ListFooterComponent={isLoading ? <TypingIndicator /> : null}
          />
        )}

        <View style={[
          styles.inputBarContainer,
          {
            marginBottom: Platform.OS === 'android' && keyboardHeight > 0 ? keyboardHeight + 8 : 0,
            paddingBottom: Platform.OS === "ios"
              ? insets.bottom + 10
              : Math.max(insets.bottom, 12)
          }
        ]}>
          <View style={styles.inputRow}>
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Ask me anything..."
              placeholderTextColor="#9ca3af"
              style={styles.textInput}
              multiline
              maxLength={300}
              editable={!isLoading}
            />
            <TouchableOpacity
              onPress={() => sendMessage(inputText)}
              disabled={!inputText.trim() || isLoading}
              style={[
                styles.sendButton,
                (!inputText.trim() || isLoading) && styles.sendButtonDisabled
              ]}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={!inputText.trim() || isLoading ? ["#e5e7eb", "#d1d5db"] : ["#1D9C93", "#2fd0a4"]}
                style={styles.sendButtonGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Ionicons
                  name="arrow-up"
                  size={22}
                  color={!inputText.trim() || isLoading ? "#9ca3af" : "#ffffff"}
                />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const markdownStyles = StyleSheet.create({
  body: {
    fontSize: 15,
    color: "#1f2937",
    lineHeight: 24,
    fontFamily: Platform.OS === "ios" ? "System" : "Roboto"
  },
  strong: { fontWeight: "700", color: "#111827" },
  em: { fontStyle: "italic" },
  bullet_list: { marginTop: 4, marginBottom: 8 },
  bullet_list_icon: { marginLeft: 4, marginRight: 8, marginTop: 2, color: "#1D9C93" },
  ordered_list_icon: { marginLeft: 4, marginRight: 8, marginTop: 2, color: "#1D9C93", fontWeight: "600" },
  list_item: { flexDirection: "row", marginTop: 6, marginBottom: 6 },
  paragraph: { marginTop: 4, marginBottom: 8 }
});

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#ffffff" },
  container: { flex: 1, backgroundColor: "#ffffff" },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, color: "#1D9C93", fontSize: 14, fontWeight: "500" },
  headerBackButton: { marginLeft: 0, paddingHorizontal: 0 },

  /* Welcome Screen */
  welcomeContainer: { flex: 1, paddingHorizontal: 24, justifyContent: "center", alignItems: "center" },
  welcomeHeaderContainer: { alignItems: "center", marginBottom: 32 },
  logoGradient: {
    width: Platform.OS === "android" ? 70 : 88, 
    height: Platform.OS === "android" ? 70 : 88, 
    borderRadius: Platform.OS === "android" ? 35 : 44,
    justifyContent: "center", alignItems: "center", marginBottom: 20,
    shadowColor: "#1D9C93", shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25, shadowRadius: 12, elevation: 6
  },
  welcomeHeading: {
    fontSize: Platform.OS === "android" ? 22 : 26,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 10,
    letterSpacing: -0.5
  },
  welcomeSubheading: {
    fontSize: Platform.OS === "android" ? 13 : 15,
    color: "#4b5563",
    textAlign: "center",
    paddingHorizontal: 15,
    lineHeight: 21
  },
  disclaimerCard: {
    flexDirection: "row",
    backgroundColor: "#f0fdfa",
    borderRadius: 16,
    padding: Platform.OS === "android" ? 15 : 18,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: "#ccfbf1",
    width: "100%"
  },
  disclaimerTextWrapper: { flex: 1 },
  disclaimerHeading: {
    fontSize: Platform.OS === "android" ? 13 : 15,
    fontWeight: "700",
    color: "#115e59",
    marginBottom: 4
  },
  disclaimerText: {
    fontSize: Platform.OS === "android" ? 11 : 13,
    color: "#0f766e",
    lineHeight: 19
  },
  suggestionsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", width: "100%", gap: 12 },
  suggestionChip: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 14,
    paddingVertical: Platform.OS === "android" ? 10 : 14,
    paddingHorizontal: 14,
    width: (SCREEN_WIDTH - 64) / 2,
    alignItems: "flex-start",
    minHeight: Platform.OS === "android" ? 56 : 64,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1
  },
  chipIcon: { marginBottom: 8 },
  suggestionText: {
    fontSize: Platform.OS === "android" ? 11 : 13,
    fontWeight: "600",
    color: "#374151"
  },

  /* Chat List */
  messageListContent: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 24 },

  /* User Layout */
  userLayout: { alignSelf: "flex-end", maxWidth: "80%", marginBottom: 24 },
  userBubble: {
    backgroundColor: "#1D9C93", borderRadius: 20, borderBottomRightRadius: 4,
    paddingHorizontal: 18, paddingVertical: 12,
    shadowColor: "#1D9C93", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 2
  },
  userText: { color: "#ffffff", fontSize: 15, lineHeight: 22, fontWeight: "500" },
  userTimestamp: { fontSize: 11, color: "#9ca3af", marginTop: 6, alignSelf: "flex-end", marginRight: 4 },

  /* Assistant Layout */
  assistantLayout: { flexDirection: "row", alignSelf: "flex-start", width: "95%", marginBottom: 24 },
  assistantAvatar: {
    width: 28, height: 28, borderRadius: 14,
    justifyContent: "center", alignItems: "center", marginRight: 12, marginTop: 4
  },
  assistantContent: { flex: 1, paddingTop: 2 },
  assistantTimestamp: { fontSize: 11, color: "#9ca3af", marginTop: 8 },

  typingBubble: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#f3f4f6",
    height: 38, paddingHorizontal: 14, borderRadius: 18, borderBottomLeftRadius: 4, marginTop: 2
  },
  typingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#6b7280", marginHorizontal: 3 },

  /* Input Bar */
  inputBarContainer: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(0, 0, 0, 0.05)",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -1 },
    shadowOpacity: 0.04,
    shadowRadius: 4
  },
  inputRow: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#f9fafb",
    borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 28, paddingHorizontal: 8, paddingVertical: 6
  },
  textInput: {
    flex: 1, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, color: "#1f2937",
    maxHeight: 120, textAlignVertical: "center"
  },
  sendButton: { width: 40, height: 40, borderRadius: 20, overflow: "hidden" },
  sendButtonDisabled: { opacity: 0.8 },
  sendButtonGradient: { width: "100%", height: "100%", justifyContent: "center", alignItems: "center" }
});