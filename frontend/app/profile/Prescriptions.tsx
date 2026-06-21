// import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from "react";
import {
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
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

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
      headerStyle: { backgroundColor: '#ffffff', elevation: 0, shadowOpacity: 0 },
      headerTitleStyle: { color: '#1D9C93', fontWeight: '700', fontSize: 18 },
      headerLeft: () => <BackButton customStyle={{ marginLeft: 0 }} />,
    });
  }, [navigation]);

  useEffect(() => {
      if (!currentUser) return;
      const q = query(
          collection(db, 'prescriptions'),
          where('userId', '==', currentUser.uid)
      );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
          const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          list.sort((a: any, b: any) => {
              const aTime = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
              const bTime = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
              return bTime - aTime;
          });
          setPrescriptions(list);
          setLoading(false);
      });
      return () => unsubscribe();
  }, [currentUser]);

  const renderItem = ({ item }: { item: any }) => {
      const date = item.createdAt?.toDate ? item.createdAt.toDate() : new Date();
      const dateString = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

      const reviewedDate = item.reviewedAt?.toDate
          ? item.reviewedAt.toDate().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
          : null;

      let statusColor = '#059669';
      let statusBg = '#ecfdf5';
      let icon = 'check-circle';
      let displayStatus = item.status || 'Pending Review';

      if (item.status === 'Pending Review' || !item.status) {
          statusColor = '#d97706';
          statusBg = '#fffbeb';
          icon = 'clock-outline';
          displayStatus = 'Pending Review';
      } else if (item.status === 'Rejected' || item.status === 'Cancelled') {
          statusColor = '#dc2626';
          statusBg = '#fef2f2';
          icon = 'close-circle';
      }
      // Any legacy "Reupload Requested" records show as amber warning
      else if (item.status === 'Reupload Requested') {
          statusColor = '#d97706';
          statusBg = '#fffbeb';
          icon = 'alert-circle-outline';
          displayStatus = 'Reupload Requested';
      }

      return (
          <View style={styles.card}>
              <TouchableOpacity style={styles.imageContainer} onPress={() => setSelectedImage(item.imageUrl)}>
                  {item.imageUrl ? (
                      <Image source={{ uri: encodeURI(item.imageUrl.replace('http://quickmeds', 'https://quickmeds')) }} style={styles.image} resizeMode="cover" />
                  ) : (
                      <View style={[styles.image, styles.imagePlaceholder]}>
                          <Ionicons name="document-text-outline" size={32} color="#aaa" />
                      </View>
                  )}
                  <View style={styles.zoomOverlay}>
                      <Ionicons name="expand" size={16} color="#fff" />
                  </View>
              </TouchableOpacity>

              <View style={styles.info}>
                  <View style={styles.headerRow}>
                      <Text style={styles.orderId}>Order #{item.orderId?.slice(0, 8) || 'N/A'}</Text>
                      <View style={[styles.badge, { backgroundColor: statusBg }]}>
                          <MaterialCommunityIcons name={icon as any} size={14} color={statusColor} />
                          <Text style={[styles.badgeText, { color: statusColor }]}>{displayStatus}</Text>
                      </View>
                  </View>

                  <Text style={styles.date}>Submitted: {dateString}</Text>
                  {reviewedDate && (
                      <Text style={[styles.date, { color: '#94a3b8', marginTop: -6 }]}>Reviewed: {reviewedDate}</Text>
                  )}

                  {item.medicines && item.medicines.length > 0 && (
                      <View style={styles.medicinesBox}>
                          <Text style={styles.medicinesLabel}>Extracted Items:</Text>
                          <Text style={styles.medicines} numberOfLines={2}>
                              {item.medicines.join(', ')}
                          </Text>
                      </View>
                  )}

                  {(item.status === 'Rejected') && item.notes ? (
                      <View style={[styles.medicinesBox, { marginTop: 8, backgroundColor: '#fef2f2', borderColor: '#fecaca' }]}>
                          <Text style={[styles.medicinesLabel, { color: '#dc2626' }]}>Rejection Reason:</Text>
                          <Text style={[styles.medicines, { color: '#991b1b' }]} numberOfLines={3}>
                              {item.notes}
                          </Text>
                      </View>
                  ) : null}
              </View>
          </View>
      );
  };

  return (
    <View style={styles.safeArea}>
        {loading ? (
            <View style={styles.center}>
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
                subtitle="Upload prescriptions during checkout to securely get medicines delivered to your doorstep!"
            />
        )}

        <Modal visible={!!selectedImage} transparent={true} animationType="fade" onRequestClose={() => setSelectedImage(null)}>
            <View style={styles.modalBg}>
                <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedImage(null)}>
                    <Ionicons name="close-circle" size={40} color="#ffffff" />
                </TouchableOpacity>
                {selectedImage && (
                    <Image source={{ uri: encodeURI(selectedImage.replace('http://quickmeds', 'https://quickmeds')) }} style={styles.fullImage} resizeMode="contain" />
                )}
            </View>
        </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC' // Softer background for premium look
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  listContainer: {
      padding: 16,
      paddingBottom: 40
  },
  card: {
      flexDirection: 'row',
      backgroundColor: '#ffffff',
      borderRadius: 16,
      padding: 14,
      marginBottom: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 3,
      borderWidth: 1,
      borderColor: '#F1F5F9',
  },
  imageContainer: {
      width: 90,
      height: 110,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: '#F1F5F9',
      position: 'relative'
  },
  image: {
      width: '100%',
      height: '100%',
  },
  imagePlaceholder: {
      justifyContent: 'center',
      alignItems: 'center'
  },
  zoomOverlay: {
      position: 'absolute',
      bottom: 6,
      right: 6,
      backgroundColor: 'rgba(0,0,0,0.4)',
      padding: 4,
      borderRadius: 8
  },
  info: {
      flex: 1,
      marginLeft: 16,
      justifyContent: 'flex-start'
  },
  headerRow: {
      flexDirection: 'column',
      alignItems: 'flex-start',
      marginBottom: 4
  },
  orderId: {
      fontSize: 17,
      fontWeight: '700',
      color: '#1E293B',
      marginBottom: 6
  },
  date: {
      fontSize: 13,
      color: '#64748B',
      fontWeight: '500',
      marginBottom: 10
  },
  medicinesBox: {
      backgroundColor: '#F8FAFC',
      padding: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#E2E8F0'
  },
  medicinesLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: '#475569',
      marginBottom: 2
  },
  medicines: {
      fontSize: 12,
      color: '#334155',
      lineHeight: 18
  },
  badge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 20,
      alignSelf: 'flex-start'
  },
  badgeText: {
      fontSize: 12,
      fontWeight: '700',
      marginLeft: 4,
  },
  modalBg: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.95)',
      justifyContent: 'center',
      alignItems: 'center'
  },
  fullImage: {
      width: SCREEN_WIDTH,
      height: SCREEN_HEIGHT * 0.8,
  },
  closeBtn: {
      position: 'absolute',
      top: Platform.OS === 'ios' ? 60 : 40,
      right: 20,
      zIndex: 10,
      padding: 8
  }
});
