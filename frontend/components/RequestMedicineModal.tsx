import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    StyleSheet,
    Platform,
    ScrollView,
    Keyboard,
    Dimensions,
    Animated,
    PanResponder,
    Pressable,
    TouchableWithoutFeedback
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { height: SCREEN_HEIGHT, width } = Dimensions.get('window');
const DISMISS_Y = SCREEN_HEIGHT + 80;
// Make the initial open a little further down
const HALF_POS = Platform.OS === 'android' ? SCREEN_HEIGHT * 0.25 : SCREEN_HEIGHT * 0.45;

const scale = width / 375;
const normalize = (size: number) => Math.round(scale * size);

interface RequestMedicineModalProps {
    isVisible: boolean;
    onClose: () => void;
    medicineName: string;
    onChangeMedicineName: (text: string) => void;
    dosage: string;
    onChangeDosage: (text: string) => void;
    onSubmit: () => void;
    isSubmitting: boolean;
}

const RequestMedicineModal: React.FC<RequestMedicineModalProps> = ({
    isVisible,
    onClose,
    medicineName,
    onChangeMedicineName,
    dosage,
    onChangeDosage,
    onSubmit,
    isSubmitting
}) => {
    const insets = useSafeAreaInsets();
    const fullPos = insets.top + 60;
    
    const [isRendered, setIsRendered] = useState(isVisible);
    const closingRef = useRef(false);
    const prevOpenRef = useRef(isVisible);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const animY = useRef(new Animated.Value(DISMISS_Y)).current;
    const isExpanded = useRef(false);

    const animateSheet = useCallback(
        (toValue: number, speed = 12, bounciness = 6, after?: () => void) => {
            Animated.spring(animY, {
                toValue,
                useNativeDriver: true,
                speed,
                bounciness,
            }).start(({ finished }) => {
                if (finished) after?.();
            });
        },
        [animY]
    );

    const animateSheetClose = useCallback(
        (after?: () => void) => {
            Animated.timing(animY, {
                toValue: DISMISS_Y,
                duration: 250,
                useNativeDriver: true,
            }).start(({ finished }) => {
                if (finished) after?.();
            });
        },
        [animY]
    );

    const requestClose = useCallback(() => {
        if (closingRef.current) return;
        closingRef.current = true;
        Keyboard.dismiss();
        animateSheetClose(() => {
            setIsRendered(false);
            isExpanded.current = false;
            onCloseRef.current();
        });
    }, [animateSheetClose]);

    useEffect(() => {
        const justOpened = isVisible && !prevOpenRef.current;
        const justClosed = !isVisible && prevOpenRef.current;
        prevOpenRef.current = isVisible;

        if (justOpened) {
            closingRef.current = false;
            setIsRendered(true);
            isExpanded.current = false;
            animY.setValue(DISMISS_Y);
            requestAnimationFrame(() => {
                animateSheet(HALF_POS);
            });
        } else if (justClosed && isRendered && !closingRef.current) {
            closingRef.current = true;
            Keyboard.dismiss();
            animateSheetClose(() => {
                setIsRendered(false);
            });
        }
    }, [isVisible, isRendered, animateSheet, animateSheetClose, animY]);

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dy) > 5,
            onPanResponderMove: (_, gestureState) => {
                const currentVal = (animY as any)._value ?? DISMISS_Y;
                const base = isExpanded.current ? fullPos : HALF_POS;
                const next = base + gestureState.dy;
                animY.setValue(Math.max(fullPos, Math.min(DISMISS_Y, next)));
            },
            onPanResponderRelease: (_, gestureState) => {
                const currentVal = (animY as any)._value ?? DISMISS_Y;

                // 1. If dragged near the bottom, just close it.
                if (currentVal > SCREEN_HEIGHT * 0.75) {
                    isExpanded.current = false;
                    requestClose();
                    return;
                }

                // 2. Velocity-based fling
                if (gestureState.vy > 1.0) {
                    // Fast swipe down
                    if (isExpanded.current) {
                        // Swiping down from expanded state -> snap to half
                        isExpanded.current = false;
                        animateSheet(HALF_POS, 14, 4);
                    } else {
                        // Swiping down from half state -> close
                        isExpanded.current = false;
                        requestClose();
                    }
                    return;
                } else if (gestureState.vy < -1.0) {
                    // Fast swipe up
                    isExpanded.current = true;
                    animateSheet(fullPos, 14, 4);
                    return;
                }

                // 3. Distance-based snapping (for slow releases)
                const distToFull = Math.abs(currentVal - fullPos);
                const distToHalf = Math.abs(currentVal - HALF_POS);
                const distToClose = Math.abs(currentVal - DISMISS_Y);

                const min = Math.min(distToFull, distToHalf, distToClose);

                if (min === distToFull) {
                    isExpanded.current = true;
                    animateSheet(fullPos, 14, 4);
                } else if (min === distToHalf) {
                    isExpanded.current = false;
                    animateSheet(HALF_POS, 14, 4);
                } else {
                    isExpanded.current = false;
                    requestClose();
                }
            },
        })
    ).current;

    if (!isRendered) return null;

    return (
        <View style={[StyleSheet.absoluteFill, { zIndex: 999 }]} pointerEvents="box-none">
            {/* Backdrop */}
            <Pressable style={StyleSheet.absoluteFill} onPress={requestClose}>
                <Animated.View
                    style={[
                        StyleSheet.absoluteFill,
                        {
                            backgroundColor: 'rgba(0,0,0,0.5)',
                            opacity: animY.interpolate({
                                inputRange: [fullPos, DISMISS_Y],
                                outputRange: [1, 0],
                                extrapolate: 'clamp',
                            }),
                        },
                    ]}
                />
            </Pressable>

            {/* Bottom Sheet */}
            <Animated.View
                style={[
                    styles.bottomSheet,
                    { transform: [{ translateY: animY }] },
                    { paddingBottom: Math.max(insets.bottom, 24) }
                ]}
            >
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View>
                        <View style={styles.dragHandleContainer} {...panResponder.panHandlers} hitSlop={{ top: 20, bottom: 20, left: 50, right: 50 }}>
                            <View style={styles.dragHandle} />
                        </View>

                        <View style={styles.headerRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.headerTitle}>Request a Medicine</Text>
                                <Text style={styles.headerDescription}>
                                    Can't find what you're looking for? Let us know and we'll source it for you.
                                </Text>
                            </View>
                            <TouchableOpacity onPress={requestClose} style={styles.closeButton}>
                                <Ionicons name="close-circle" size={28} color="#aaa" />
                            </TouchableOpacity>
                        </View>
                    </View>
                </TouchableWithoutFeedback>

                {/* Keyboard interaction: ScrollView allows scrolling manually if keyboard hides input */}
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.scrollContent}
                >
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Medicine Name *</Text>
                        <TextInput
                            style={styles.input}
                            value={medicineName}
                            onChangeText={onChangeMedicineName}
                            placeholder="Enter medicine name"
                            placeholderTextColor="#999"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Dosage / Additional Info (Optional)</Text>
                        <TextInput
                            style={[styles.input, styles.textArea]}
                            value={dosage}
                            onChangeText={onChangeDosage}
                            placeholder="E.g., 500mg tablets, syrup..."
                            placeholderTextColor="#999"
                            multiline={true}
                            textAlignVertical="top"
                        />
                    </View>

                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={[styles.submitButton, isSubmitting && { opacity: 0.7 }]}
                            onPress={onSubmit}
                            disabled={isSubmitting || !medicineName.trim()}
                        >
                            {isSubmitting ? (
                                <ActivityIndicator color="#fff" size="small" />
                            ) : (
                                <Text style={styles.submitText}>Submit Request</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    bottomSheet: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: SCREEN_HEIGHT,
        backgroundColor: '#fff',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        paddingHorizontal: 20,
        paddingTop: 0,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
        elevation: 10,
    },
    dragHandleContainer: {
        alignItems: 'center',
        paddingTop: 10,
        paddingBottom: 24,
    },
    dragHandle: {
        width: 48,
        height: 5,
        borderRadius: 3,
        backgroundColor: '#E0E0E0',
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 24,
    },
    headerTitle: {
        fontFamily: 'sora',
        fontSize: normalize(20),
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 6,
    },
    headerDescription: {
        fontFamily: 'sora_light',
        fontSize: normalize(14),
        color: '#666',
        lineHeight: 20,
    },
    closeButton: {
        padding: 4,
        marginTop: -4,
        marginRight: -4,
    },
    scrollContent: {
        paddingBottom: SCREEN_HEIGHT * 0.4, // Provide enough bottom padding so user can scroll above keyboard
    },
    inputGroup: {
        marginBottom: 24,
    },
    label: {
        fontFamily: 'sora',
        fontSize: normalize(15),
        color: '#444',
        marginBottom: 8,
        fontWeight: '600'
    },
    input: {
        borderWidth: 1,
        borderColor: '#e0e0e0',
        borderRadius: 20,
        padding: 16,
        fontSize: normalize(16),
        fontFamily: 'sora_light',
        color: '#333',
        backgroundColor: '#fafafa',
    },
    textArea: {
        height: 100,
        paddingTop: 16,
    },
    footer: {
        marginTop: 4,
    },
    submitButton: {
        backgroundColor: Colors.light.primary,
        paddingVertical: 16,
        borderRadius: 20,
        alignItems: 'center',
        shadowColor: Colors.light.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
        elevation: 4,
    },
    submitText: {
        fontFamily: 'sora',
        fontSize: normalize(16),
        color: '#fff',
        fontWeight: 'bold'
    }
});

export default RequestMedicineModal;
