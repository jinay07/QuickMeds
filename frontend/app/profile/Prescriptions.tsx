import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from "react";
import {
    KeyboardAvoidingView,
    StyleSheet,
    Dimensions,
    Platform,
    View,
    Text,
    FlatList,
    Image,
    ActivityIndicator,
    TouchableOpacity,
    Modal
} from 'react-native';
import { useRouter, useNavigation } from "expo-router";
import BackButton from "@/components/BackButton";
import EmptyState from "@/components/EmptyState";
import { db } from '../../services/firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';
const widthScale = SCREEN_WIDTH / 375;
const heightScale = SCREEN_HEIGHT / 812;
const scale = Math.min(widthScale, heightScale);
const normalize = (size: number) => {
  const newSize = size * scale;
  return Math.round(Platform.OS === 'ios' ? newSize : newSize * 1.0);
};

const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32)
};

export default function Prescriptions() {
  const router = useRouter();
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  React.useEffect(() => {
    navigation.setOptions({
      headerTitle: 'My Prescriptions',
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
      headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
      
    });
  }, [navigation]);

  useEffect(() => {
      if (!currentUser) return;
      const q = query(
          collection(db, 'prescriptions'),
          where('userId', '==', currentUser.uid),
          orderBy('createdAt', 'desc')
      );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
          const list = snapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
          }));
          setPrescriptions(list);
          setLoading(false);
      });

      return () => unsubscribe();
  }, [currentUser]);

  const renderItem = ({ item }: { item: any }) => {
      const date = item.createdAt?.toDate ? item.createdAt.toDate() : new Date();
      const dateString = date.toLocaleDateString();
      
      let statusColor = '#059669'; // Green (Approved)
      let statusBg = '#d1fae5';
      let icon = 'check-circle';
      
      if (item.status === 'Pending Review') {
          statusColor = '#d97706';
          statusBg = '#fef3c7';
          icon = 'clock-outline';
      } else if (item.status === 'Rejected' || item.status === 'Cancelled') {
          statusColor = '#dc2626';
          statusBg = '#fee2e2';
          icon = 'close-circle';
      }

      return (
          <View style={styles.card}>
              <TouchableOpacity onPress={() => setSelectedImage(item.imageUrl)}>
                  <Image source={{ uri: item.imageUrl }} style={styles.image} />
              </TouchableOpacity>
              <View style={styles.info}>
                  <Text style={styles.orderId}>Order #{item.orderId?.slice(0,8)}</Text>
                  <Text style={styles.date}>{dateString}</Text>
                  
                  {item.medicines && item.medicines.length > 0 && (
                      <Text style={styles.medicines} numberOfLines={2}>
                          {item.medicines.join(', ')}
                      </Text>
                  )}

                  <View style={[styles.badge, { backgroundColor: statusBg }]}>
                      <MaterialCommunityIcons name={icon as any} size={14} color={statusColor} />
                      <Text style={[styles.badgeText, { color: statusColor }]}>{item.status}</Text>
                  </View>
              </View>
          </View>
      );
  };

  return (
    <SafeAreaView style={[styles.safeArea, isIOS && { marginTop: -normalize(15) }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        
        {loading ? (
            <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
                <ActivityIndicator size="large" color="#1D9C93" />
            </View>
        ) : prescriptions.length > 0 ? (
            <FlatList
                data={prescriptions}
                keyExtractor={(item) => item.id}
                renderItem={renderItem}
                contentContainerStyle={styles.listContainer}
                showsVerticalScrollIndicator={false}
            />
        ) : (
            <EmptyState
                icon="prescriptions"
                title="Your Prescription Vault is Empty"
                subtitle="Upload prescriptions to safely get medicines delivered right to your doorstep!"
            />
        )}

        {/* Fullscreen Image Modal */}
        <Modal visible={!!selectedImage} transparent={true} animationType="fade" onRequestClose={() => setSelectedImage(null)}>
            <TouchableOpacity style={styles.modalBg} activeOpacity={1} onPress={() => setSelectedImage(null)}>
                <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedImage(null)}>
                    <Ionicons name="close-circle" size={36} color="#fff" />
                </TouchableOpacity>
                {selectedImage && (
                    <Image source={{ uri: selectedImage }} style={styles.fullImage} resizeMode="contain" />
                )}
            </TouchableOpacity>
        </Modal>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  headerBackButton: {
    marginLeft: 0,
    paddingHorizontal: 0,
  },
  listContainer: {
      padding: spacing.md,
  },
  card: {
      flexDirection: 'row',
      backgroundColor: '#f9f9f9',
      borderRadius: 12,
      padding: spacing.sm,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: '#eee',
      alignItems: 'center'
  },
  image: {
      width: 80,
      height: 100,
      borderRadius: 8,
      backgroundColor: '#e0e0e0',
  },
  info: {
      flex: 1,
      marginLeft: spacing.md,
      justifyContent: 'center'
  },
  orderId: {
      fontSize: 16,
      fontWeight: 'bold',
      color: '#333'
  },
  date: {
      fontSize: 12,
      color: '#666',
      marginTop: 2,
      marginBottom: 6
  },
  medicines: {
      fontSize: 13,
      color: '#444',
      marginBottom: 8
  },
  badge: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
  },
  badgeText: {
      fontSize: 11,
      fontWeight: 'bold',
      marginLeft: 4,
  },
  modalBg: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.9)',
      justifyContent: 'center',
      alignItems: 'center'
  },
  fullImage: {
      width: '90%',
      height: '80%',
      borderRadius: 12
  },
  closeBtn: {
      position: 'absolute',
      top: 50,
      right: 20,
      zIndex: 10
  }
});
