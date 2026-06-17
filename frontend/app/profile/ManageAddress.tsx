import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Platform, ScrollView, Alert, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter, useNavigation } from 'expo-router';
import BackButton from '@/components/BackButton';
import { getFirestore, collection, deleteDoc, doc, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { Colors } from '@/constants/Colors';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

// Responsive scaling
const widthScale = SCREEN_WIDTH / 375;
const scale = widthScale;

const normalize = (size: number) => {
  const newSize = size * scale;
  return Math.round(newSize);
};

const spacing = {
  xs: normalize(4),
  sm: normalize(8),
  md: normalize(16),
  lg: normalize(24),
  xl: normalize(32)
};

export default function ManageAddress() {
  const router = useRouter();
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const [addresses, setAddresses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: 'Manage Address',
      headerTitleAlign: 'center',
      headerShown: true,
      headerStyle: {
        backgroundColor: '#fff',
        ...(Platform.OS === 'ios' && {
          shadowColor: 'transparent',
          shadowOpacity: 0,
        }),
      },
      headerTitleStyle: {
        color: '#1D9C93',
        fontWeight: '600',
        fontSize: 18,
      },
      headerLeft: () => <BackButton customStyle={styles.headerBackButton} />,
      headerLeftContainerStyle: {
        paddingLeft: 15,
      },
    });
  }, [navigation]);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(collection(db, 'users', currentUser.uid, 'addresses'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const addressList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAddresses(addressList);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching addresses:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  const handleDelete = (id: string) => {
    Alert.alert(
      "Remove Address",
      "Are you sure you want to remove this address?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          onPress: async () => {
            if (!currentUser) return;
            try {
              const db = getFirestore();
              await deleteDoc(doc(db, 'users', currentUser.uid, 'addresses', id));
            } catch (error) {
              console.error("Error removing address:", error);
              Alert.alert("Error", "Failed to remove address");
            }
          }
        }
      ]
    );
  };

  const handleEdit = (item: any) => {
    router.push({
      pathname: '/profile/AddAddress',
      params: {
        mode: 'edit',
        id: item.id,
        data: JSON.stringify(item)
      }
    });
  };

  return (
    <View style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>

        {/* Add New Button */}
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/profile/AddAddress')}
        >
          <Text style={styles.addButtonText}>Add New</Text>
        </TouchableOpacity>

        {/* Safety Banner */}
        <View style={styles.banner}>
          <View style={styles.bannerIconContainer}>
            <MaterialIcons name="verified-user" size={normalize(24)} color="#fff" />
          </View>
          <Text style={styles.bannerText}>
            Items will be safely packed & Sanitized. Pay online for contactless delivery
          </Text>
        </View>

        {/* Address List */}
        {loading ? (
          <ActivityIndicator size="large" color={Colors.light.primary} style={{ marginTop: 20 }} />
        ) : addresses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Image
              source={require('../../assets/images/location.png')}
              style={styles.emptyImage}
              resizeMode="contain"
            />
            <Text style={styles.emptyTitle}>No Addresses Found</Text>
            <Text style={styles.emptySubtitle}>
              Please add a delivery address to proceed with your orders.
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {addresses.map((item) => (
              <View key={item.id} style={styles.addressCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.iconWrapper}>
                    <Ionicons
                      name={item.type === 'Work' ? 'briefcase' : item.type === 'Other' ? 'location' : 'home'}
                      size={20}
                      color={Colors.light.primary}
                    />
                  </View>
                  <Text style={styles.addressType}>{item.type || 'Home'}</Text>
                </View>

                <View style={styles.cardContent}>
                  <Text style={styles.nameText}>{item.name}</Text>
                  <Text style={styles.addressText}>{item.houseNo}</Text>
                  <Text style={styles.addressText}>{item.street}</Text>
                  <Text style={styles.addressText}>
                    {[item.locality, item.city, item.state].filter(Boolean).join(', ')} - {item.pincode}
                  </Text>
                  <Text style={styles.mobileText}>{item.mobile}</Text>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity style={styles.actionBtn} onPress={() => handleDelete(item.id)}>
                    <MaterialIcons name="delete-outline" size={18} color="#999" />
                    <Text style={[styles.actionText, { color: '#999' }]}>Remove</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.actionBtn} onPress={() => handleEdit(item)}>
                    <MaterialIcons name="edit" size={18} color={Colors.light.primary} />
                    <Text style={[styles.actionText, { color: Colors.light.primary }]}>Edit</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff'
  },
  container: {
    padding: spacing.md,
    paddingTop: Platform.OS === 'ios' ? spacing.md : spacing.sm // Little downwards
  },
  headerBackButton: {
    marginLeft: 0,
    paddingHorizontal: 0,
  },
  addButton: {
    borderWidth: 1,
    borderColor: Colors.light.primary, // Green outline
    borderRadius: 8,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.md,
    backgroundColor: '#fff', // White bg
    marginTop: 10
  },
  addButtonText: {
    color: Colors.light.primary,
    fontSize: normalize(20),
    fontWeight: '600'
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E0F7FA', // Light blue/cyan bg
    padding: spacing.md,
    borderRadius: 8,
    marginBottom: spacing.lg
  },
  bannerIconContainer: {
    backgroundColor: '#0288D1', // Blue icon bg
    borderRadius: 20,
    padding: 2,
    marginRight: spacing.sm,
    // Using a shield icon as per image roughly
  },
  bannerText: {
    flex: 1,
    fontSize: normalize(12),
    color: '#555',
    lineHeight: 18,
    fontWeight: Platform.OS === 'android' ? '400' : '500'
  },
  listContainer: {
    gap: spacing.md
  },
  addressCard: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 20, // Match inputs
    padding: spacing.md,
    backgroundColor: '#fff'
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm
  },
  iconWrapper: {
    marginRight: spacing.sm
  },
  addressType: {
    fontSize: normalize(16),
    fontWeight: '600',
    color: '#333'
  },
  cardContent: {
    marginLeft: 30, // Align with text start (skipping icon width)
    marginBottom: spacing.md
  },
  nameText: {
    fontSize: normalize(14),
    fontWeight: '500',
    color: '#333',
    marginBottom: 2
  },
  addressText: {
    fontSize: normalize(14),
    color: '#555',
    marginBottom: 4,
    lineHeight: 20
  },
  mobileText: {
    fontSize: normalize(14),
    color: '#333'
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between', // Remove on left, Edit on right
    // Actually image 3 shows Remove and Edit at bottom right aligned or spaced?
    // "Remove" (trash icon) ... "Edit" (pencil icon)
    // Let's space them out or put securely
    borderTopWidth: 1,
    borderTopColor: '#f5f5f5',
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
    gap: spacing.lg,
    marginLeft: 30
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  actionText: {
    fontSize: normalize(14),
    color: '#666',
    fontWeight: '500'
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(40),
    paddingHorizontal: spacing.lg,
  },
  emptyImage: {
    width: normalize(150),
    height: normalize(150),
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: normalize(18),
    fontWeight: '600',
    color: '#333',
    marginBottom: spacing.xs,
  },
  emptySubtitle: {
    fontSize: normalize(14),
    color: '#888',
    textAlign: 'center',
    lineHeight: normalize(20),
  }
});
