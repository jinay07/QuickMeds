import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform, Alert, Animated, PanResponder, Dimensions, LayoutAnimation, UIManager, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { collection, addDoc, onSnapshot, query, where, serverTimestamp } from 'firebase/firestore';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}
import { db } from '../../services/firebase';
import { useNavigation, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { sendAdminNotification } from '../../utils/notifications';
import BackButton from '@/components/BackButton';
import { Ionicons } from '@expo/vector-icons';

const CATEGORIES = [
  "Delivery Issue",
  "Wrong Medicine",
  "App Bug",
  "Refund / Payment",
  "Other"
];

export default function Complaints() {
    const [complaints, setComplaints] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalVisible, setModalVisible] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    
    const animValue = useRef(new Animated.Value(0)).current;
    const isExpandedRef = useRef(isExpanded);

    useEffect(() => {
        isExpandedRef.current = isExpanded;
    }, [isExpanded]);

    const openModal = () => {
        setModalVisible(true);
    };

    const heightAnim = useRef(new Animated.Value(0)).current;

    const closeModal = () => {
        Animated.parallel([
            Animated.timing(animValue, {
                toValue: 0,
                duration: 300,
                useNativeDriver: true,
            }),
            Animated.timing(heightAnim, {
                toValue: 0,
                duration: 300,
                useNativeDriver: false,
            })
        ]).start(() => {
            setModalVisible(false);
            setIsExpanded(false);
        });
    };

    const toggleExpand = (expand: boolean) => {
        setIsExpanded(expand);
        Animated.timing(heightAnim, {
            toValue: expand ? 1 : 0,
            duration: 300,
            useNativeDriver: false,
        }).start();
    };

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onPanResponderRelease: (evt, gestureState) => {
                if (gestureState.dy > 50 || gestureState.vy > 1.5) {
                    if (isExpandedRef.current) {
                        if (gestureState.vy > 1.5) {
                            closeModal();
                        } else {
                            toggleExpand(false);
                        }
                    } else {
                        closeModal();
                    }
                } else if (gestureState.dy < -50 || gestureState.vy < -1.5) {
                    toggleExpand(true);
                } else if (Math.abs(gestureState.dx) < 10 && Math.abs(gestureState.dy) < 10) {
                    toggleExpand(!isExpandedRef.current);
                }
            }
        })
    ).current;
    
    // Form state
    const [selectedCategory, setSelectedCategory] = useState("Delivery Issue");
    const [description, setDescription] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const navigation = useNavigation();
    const { currentUser } = useAuth();

    useEffect(() => {
        navigation.setOptions({
            headerTitle: 'Support Tickets',
            headerTitleAlign: 'center',
            headerShown: true,
            headerStyle: { backgroundColor: '#fff' },
            headerTitleStyle: { color: Colors.light.primary, fontWeight: '600', fontSize: 18 },
            headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
        });
    }, []);

    const fetchComplaints = () => {
        if (!currentUser) return;
        setLoading(true);

        const q = query(collection(db, 'complaints'), where('userId', '==', currentUser.uid));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetched = snapshot.docs.map(d => ({
                id: d.id,
                ...d.data()
            }));

            // Sort manually as we might not have a composite index created yet
            fetched.sort((a: any, b: any) => {
                const timeA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
                const timeB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
                return timeB - timeA;
            });

            setComplaints(fetched);
            setLoading(false);
        }, (error) => {
            console.error("Error fetching complaints:", error);
            setLoading(false);
        });

        return unsubscribe;
    };

    useFocusEffect(
        useCallback(() => {
            let unsub: () => void;
            if (currentUser) {
                unsub = fetchComplaints() as any;
            }
            return () => {
                if (unsub) unsub();
            };
        }, [currentUser])
    );

    const handleSubmitTicket = async () => {
        if (!currentUser) {
            alert("You must be logged in to submit a ticket.");
            return;
        }

        if (!description.trim()) {
            alert("Please enter a description for your issue.");
            return;
        }

        setIsSubmitting(true);
        try {
            const docRef = await addDoc(collection(db, 'complaints'), {
                userId: currentUser.uid,
                userType: 'Customer',
                subject: selectedCategory,
                description: description.trim(),
                status: 'Open',
                createdAt: serverTimestamp()
            });

            sendAdminNotification(
                'Complaint',
                'New Support Ticket',
                `${selectedCategory} complaint filed.`,
                docRef.id,
                '/dashboard/complaints'
            );
            closeModal();
            setDescription("");
            setSelectedCategory("Delivery Issue");
        } catch (error) {
            console.error("Error creating ticket:", error);
            alert("Could not submit ticket. Try again later.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const renderTicket = ({ item }: { item: any }) => {
        const date = item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'Just now';
        
        let statusColor = '#ef4444'; // Open (Red)
        if (item.status === 'Investigating') statusColor = '#f59e0b'; // Amber
        if (item.status === 'Resolved') statusColor = '#10b981'; // Green

        return (
            <View style={styles.card}>
                <View style={styles.cardHeader}>
                    <Text style={styles.ticketSubject}>{item.subject}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: `${statusColor}15` }]}>
                        <Text style={[styles.statusText, { color: statusColor }]}>{item.status || 'Open'}</Text>
                    </View>
                </View>
                <Text style={styles.dateText}>Created on {date}</Text>
                
                <View style={styles.descriptionBox}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#475569', marginBottom: 4 }}>Customer Issue:</Text>
                    <Text style={styles.descriptionText}>{item.description}</Text>
                </View>

                {item.adminReply && (
                    <View style={styles.replyBox}>
                        <View style={styles.replyHeader}>
                            <Ionicons name="chatbubbles" size={14} color={Colors.light.primary} />
                            <Text style={styles.replyTitle}>Admin Reply</Text>
                        </View>
                        <Text style={styles.replyText}>{item.adminReply}</Text>
                    </View>
                )}
            </View>
        );
    };

    if (loading) {
        return <View style={styles.center}><ActivityIndicator size="large" color={Colors.light.primary} /></View>;
    }

    return (
        <View style={styles.container}>
            <FlatList
                data={complaints}
                renderItem={renderTicket}
                keyExtractor={item => item.id}
                contentContainerStyle={[
                    styles.listContent,
                    complaints.length === 0 && { flexGrow: 1, justifyContent: 'center', paddingBottom: 0 }
                ]}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Ionicons name="help-buoy-outline" size={60} color="#ccc" />
                        <Text style={styles.emptyText}>No support tickets yet</Text>
                    </View>
                }
            />

            <TouchableOpacity 
                style={styles.fab}
                onPress={openModal}
            >
                <Ionicons name="add" size={28} color="#fff" />
            </TouchableOpacity>

            <Modal
                visible={isModalVisible}
                animationType="none"
                transparent={true}
                onRequestClose={closeModal}
                onShow={() => {
                    Animated.timing(animValue, {
                        toValue: 1,
                        duration: 300,
                        useNativeDriver: true,
                    }).start();
                }}
            >
                <KeyboardAvoidingView 
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.modalWrapper}
                >
                    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)', opacity: animValue }]}>
                        <TouchableOpacity 
                            style={StyleSheet.absoluteFill} 
                            activeOpacity={1} 
                            onPress={closeModal} 
                        />
                    </Animated.View>

                    <Animated.View style={{ 
                        width: '100%',
                        position: 'absolute',
                        bottom: 0,
                        transform: [{ 
                            translateY: animValue.interpolate({
                                inputRange: [0, 1],
                                outputRange: [Dimensions.get('window').height, 0]
                            }) 
                        }] 
                    }}>
                        <Animated.View style={[
                            styles.modalContent, 
                            { 
                                height: heightAnim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [Dimensions.get('window').height * 0.6, Dimensions.get('window').height * 0.9]
                                })
                            }
                        ]}>
                            <View 
                                {...panResponder.panHandlers} 
                                style={styles.dragHandleContainer}
                            >
                                <View style={styles.dragHandle} />
                            </View>
                                <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>New Support Ticket</Text>
                            <TouchableOpacity onPress={closeModal}>
                                <Ionicons name="close" size={24} color="#555" />
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.label}>Select Category</Text>
                        <View style={styles.chipsContainer}>
                            {CATEGORIES.map((cat) => (
                                <TouchableOpacity 
                                    key={cat}
                                    style={[styles.chip, selectedCategory === cat && styles.chipActive]}
                                    onPress={() => setSelectedCategory(cat)}
                                >
                                    <Text style={[styles.chipText, selectedCategory === cat && styles.chipTextActive]}>
                                        {cat}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text style={styles.label}>Description</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Please describe your issue in detail..."
                            multiline
                            numberOfLines={4}
                            value={description}
                            onChangeText={setDescription}
                            textAlignVertical="top"
                        />

                        <TouchableOpacity 
                            style={[styles.submitBtn, isSubmitting && { opacity: 0.7 }]}
                            onPress={handleSubmitTicket}
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={styles.submitBtnText}>Submit Ticket</Text>
                            )}
                        </TouchableOpacity>
                        </Animated.View>
                    </Animated.View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    listContent: { padding: 16, paddingBottom: 100 },
    
    card: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
    ticketSubject: { fontSize: 16, fontWeight: '700', color: '#1e293b', flex: 1, marginRight: 12 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, flexShrink: 0 },
    statusText: { fontSize: 12, fontWeight: '700' },
    dateText: { fontSize: 12, color: '#94a3b8', marginBottom: 12 },
    
    descriptionBox: { backgroundColor: '#f1f5f9', padding: 12, borderRadius: 8 },
    descriptionText: { fontSize: 14, color: '#475569', lineHeight: 20 },
    
    replyBox: { backgroundColor: '#f0fdf4', padding: 12, borderRadius: 8, marginTop: 12, borderWidth: 1, borderColor: '#dcfce7' },
    replyHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
    replyTitle: { fontSize: 13, fontWeight: '700', color: Colors.light.primary, marginLeft: 6 },
    replyText: { fontSize: 14, color: '#166534', lineHeight: 20 },

    emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    emptyText: { marginTop: 12, fontSize: 16, color: '#94a3b8', textAlign: 'center' },

    fab: {
        position: 'absolute',
        bottom: 48,
        right: 24,
        backgroundColor: Colors.light.primary,
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 4
    },

    modalWrapper: { flex: 1, justifyContent: 'flex-end' },
    modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingBottom: 24, paddingTop: 12, minHeight: '60%' },
    dragHandleContainer: { width: '100%', alignItems: 'center', paddingBottom: 16 },
    dragHandle: { width: 50, height: 5, backgroundColor: '#cbd5e1', borderRadius: 3 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    modalTitle: { fontSize: 20, fontWeight: '700', color: '#1e293b' },
    
    label: { fontSize: 14, fontWeight: '600', color: '#475569', marginBottom: 12, marginTop: 8 },
    chipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
    chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
    chipActive: { backgroundColor: Colors.light.primary, borderColor: Colors.light.primary },
    chipText: { fontSize: 14, color: '#64748b', fontWeight: '500' },
    chipTextActive: { color: '#fff', fontWeight: '600' },
    
    input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 16, fontSize: 15, color: '#1e293b', minHeight: 100, marginBottom: 24 },
    submitBtn: { backgroundColor: Colors.light.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
    submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' }
});
