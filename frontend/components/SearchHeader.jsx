import { StyleSheet, StatusBar, View, Text, Image, TouchableOpacity, TextInput, Button, Alert, Platform, Modal, ScrollView, Animated } from 'react-native'
import { Colors } from '../constants/Colors'
import React, { useState, useEffect } from 'react'
import { useRouter } from 'expo-router';
import BackButton from './BackButton';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../services/firebase';
import { collection, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';

const SearchHeader = ({ showBackButton = false, title }) => {
  const [cartCount, setCartCount] = useState(3); // Dynamic cart count
  const [headerPadding, setHeaderPadding] = useState(Platform.OS === 'ios' ? 70 : 0);

  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'android') {
      const padding = StatusBar.currentHeight ? StatusBar.currentHeight + 5 : 0;
      setHeaderPadding(padding);
    }
  }, []);

  const { currentUser } = useAuth();
  const [defaultAddress, setDefaultAddress] = useState(null);

  useEffect(() => {
    if (currentUser) {
      fetchAddress();
    }
  }, [currentUser]);

  const fetchAddress = async () => {
    try {
      const addressSnap = await getDocs(collection(db, 'customers', currentUser.uid, 'addresses'));
      if (!addressSnap.empty) {
          setDefaultAddress(addressSnap.docs[0].data());
      }
    } catch(e) {
      console.log('Error fetching address for header:', e);
    }
  };

  const [activeOrders, setActiveOrders] = useState([]);
  const [trackingModalVisible, setTrackingModalVisible] = useState(false);
  const [now, setNow] = useState(Date.now());
  const slideAnim = useState(new Animated.Value(300))[0];

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (trackingModalVisible) {
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start();
    } else {
      Animated.timing(slideAnim, { toValue: 300, duration: 200, useNativeDriver: true }).start();
    }
  }, [trackingModalVisible]);

  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(db, 'orders'), where('userId', '==', currentUser.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const orders = [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.status !== 'Delivered') {
          if (data.createdAt) {
            const orderDate = data.createdAt.toDate();
            if (orderDate >= today) {
              orders.push({ id: doc.id, ...data });
            }
          }
        }
      });
      setActiveOrders(orders);
    });
    return () => unsubscribe();
  }, [currentUser]);

  const processedOrders = activeOrders.map(data => {
    const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().getTime() :
        (data.createdAt instanceof Date ? data.createdAt.getTime() : new Date(data.createdAt).getTime());

    const estimatedDelivery = data.estimatedDelivery?.toDate ? data.estimatedDelivery.toDate().getTime() :
        (data.estimatedDelivery ? new Date(data.estimatedDelivery).getTime() : createdAt + 900000);
    
    let earlyOffset = 0;
    if (data.id) {
        const magicNumber = data.id.charCodeAt(0) % 3;
        if (magicNumber === 1) earlyOffset = 2 * 60 * 1000;
        if (magicNumber === 2) earlyOffset = 5 * 60 * 1000;
    }

    const totalDuration = Math.max(60000, estimatedDelivery - createdAt - earlyOffset);
    const elapsed = now - createdAt;

    let displayStatus = data.status;
    if (data.status !== 'Delivered' && data.status !== 'Cancelled') {
        if (elapsed >= totalDuration) displayStatus = 'Delivered';
        else if (elapsed >= totalDuration * 0.60) displayStatus = 'Out for Delivery';
        else if (elapsed >= totalDuration * 0.35) displayStatus = 'Dispatched';
        else if (elapsed >= totalDuration * 0.20) displayStatus = 'Packed';
        else if (elapsed >= totalDuration * 0.05) displayStatus = 'Confirmed by Store';
        else displayStatus = 'Order Placed';
    }

    let remainingMs = Math.max(0, estimatedDelivery - earlyOffset - now);
    if (displayStatus === 'Delivered') remainingMs = 0;
    const remainingMins = Math.ceil(remainingMs / 60000);

    return {
        ...data,
        displayStatus,
        displayEta: remainingMins,
        earlyOffsetMins: Math.round(earlyOffset / 60000),
        deliveredAt: createdAt + totalDuration
    };
  }).filter(o => {
      if (o.displayStatus === 'Cancelled') {
          const updatedAtTime = o.updatedAt?.toDate ? o.updatedAt.toDate().getTime() : 
            (o.updatedAt ? new Date(o.updatedAt).getTime() : 0);
          return (now - updatedAtTime) < 120000; // Show for 2 minutes
      }
      if (o.displayStatus !== 'Delivered') return true;
      // Show delivered orders for up to 10 minutes after delivery to reassure user
      return (now - o.deliveredAt) < 10 * 60000;
  });

  const myfunc = () => {
    Alert.alert("Added to Cart", "Item successfully added to cart", [{ text: "Cancel" }, { text: "Ok" }])
  }

  return (
    <View style={styles.header}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingTop: headerPadding, marginRight: 17 }} >
        {showBackButton ? (
          <BackButton customStyle={styles.headerBackButton} />
        ) : null}
        
        {title ? (
           <Text style={styles.head_text}>{title}</Text>
        ) : (
          <View style={{ flex: 1, paddingLeft: 20, flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity 
               style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
               onPress={() => router.push('/profile/ManageAddress')}
               activeOpacity={0.7}
            >
              <Ionicons name="location-sharp" size={24} color={Colors.light.primary} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#1c1c1c' }}>
                    {defaultAddress ? (defaultAddress.type || 'Home').toUpperCase() : 'SELECT LOCATION'}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={Colors.light.primary} style={{ marginLeft: 4, marginTop: 1 }} />
                </View>
                <Text style={{ fontSize: 13, color: '#666', marginTop: 2 }} numberOfLines={1}>
                  {defaultAddress 
                    ? `${defaultAddress.city || ''}, ${defaultAddress.pincode || ''}`
                    : 'Click to add a delivery address'}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Quick Delivery ETA Badge */}
            <TouchableOpacity 
                activeOpacity={0.7}
                onPress={() => {
                    if (processedOrders.length > 0) {
                        setTrackingModalVisible(true);
                    }
                }}
                style={{ 
                    flexShrink: 1,
                    maxWidth: '60%',
                    flexDirection: 'row', 
                    alignItems: 'center', 
                    backgroundColor: processedOrders.length > 0 ? '#ecfdf5' : '#fffbeb', 
                    paddingHorizontal: 6, 
                    paddingVertical: 6, 
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: processedOrders.length > 0 ? '#6ee7b7' : '#fde68a',
                    shadowColor: processedOrders.length > 0 ? '#059669' : '#d97706',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 2,
                    elevation: 2,
                    marginLeft: 8
                }}
            >
               <View style={{ 
                 backgroundColor: processedOrders.length > 0 ? '#d1fae5' : '#fef3c7', 
                 padding: 4, 
                 borderRadius: 20, 
                 marginRight: 6 
               }}>
                 <Text style={{ fontSize: 14 }}>{processedOrders.length > 0 ? '🛵' : '⚡'}</Text>
               </View>
               <View style={{ flexShrink: 1, paddingRight: 4, justifyContent: 'center' }}>
                 {processedOrders.length === 0 ? (
                   <>
                     <Text style={{ fontSize: 9, fontWeight: '800', color: '#b45309', marginBottom: 1 }} numberOfLines={1}>QUICKMEDS PROMISE</Text>
                     <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#d97706' }} numberOfLines={1}>Ready when you need</Text>
                   </>
                  ) : processedOrders.length === 1 ? (
                    <>
                      <Text style={{ fontSize: 9, fontWeight: '800', color: processedOrders[0].displayStatus === 'Cancelled' ? '#b91c1c' : '#047857', marginBottom: 1 }} numberOfLines={1}>
                        {processedOrders[0].displayStatus === 'Delivered' ? 'DELIVERED SUCCESSFULLY 🎉' :
                         processedOrders[0].displayStatus === 'Cancelled' ? 'ORDER CANCELLED ❌' :
                        processedOrders[0].displayStatus === 'Order Placed' ? 'WE GOT YOUR REQUEST' :
                        processedOrders[0].displayStatus === 'Confirmed by Store' ? 'PREPARING WITH CARE' :
                        processedOrders[0].displayStatus === 'Packed' ? 'PACKED WITH LOVE 💚' :
                        processedOrders[0].displayStatus === 'Dispatched' ? 'HEALING ON THE WAY' :
                        processedOrders[0].displayStatus === 'Out for Delivery' ? 'ALMOST THERE, STAY STRONG' :
                        processedOrders[0].displayStatus.toUpperCase()}
                     </Text>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: processedOrders[0].displayStatus === 'Cancelled' ? '#dc2626' : '#059669' }} numberOfLines={1}>
                        {processedOrders[0].displayStatus === 'Delivered' 
                            ? (processedOrders[0].earlyOffsetMins > 0 ? `Reached ${processedOrders[0].earlyOffsetMins} Mins Early!` : 'Reached On Time!')
                            : processedOrders[0].displayStatus === 'Cancelled'
                            ? 'Refund initiated if paid'
                            : `${processedOrders[0].displayEta} Mins • ${processedOrders[0].displayStatus}`}
                      </Text>
                    </>
                  ) : (
                   <>
                     <Text style={{ fontSize: 9, fontWeight: '800', color: '#047857', marginBottom: 1 }} numberOfLines={1}>HEALING IS ON THE WAY</Text>
                     <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#059669' }} numberOfLines={1}>
                       {processedOrders.every(o => o.displayStatus === 'Delivered') 
                           ? 'All Orders Delivered!' 
                           : `${Math.min(...processedOrders.filter(o => o.displayStatus !== 'Delivered').map(o => o.displayEta))} Mins • ${processedOrders.length} Orders`}
                     </Text>
                   </>
                 )}
               </View>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }} >
        <TouchableOpacity style={styles.searchbar} onPress={() => {
          router.push({
            pathname: "/search"
          })
        }}>
          <Image style={styles.search_img} source={require("../assets/images/search.png")} />
          <Text style={styles.searchbar_txt} numberOfLines={1} ellipsizeMode="tail">Search medicines...</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push({
          pathname: '/camera'
        })}>
          <View style={styles.camera_out}>
            <Image style={styles.camera_img} source={require("../assets/images/scan.png")} />
          </View>
        </TouchableOpacity>
      </View>

      {/* Live Tracking Modal */}
      <Modal visible={trackingModalVisible} animationType="fade" transparent={true} onRequestClose={() => setTrackingModalVisible(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setTrackingModalVisible(false)}>
          <Animated.View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, minHeight: 300, maxHeight: '80%', transform: [{ translateY: slideAnim }] }}>
            <TouchableOpacity activeOpacity={1}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#333' }}>Live Order Tracking</Text>
                <TouchableOpacity onPress={() => setTrackingModalVisible(false)}>
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                {processedOrders.map(order => (
                  <View key={order.id} style={{ backgroundColor: '#f9f9f9', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#eee' }}>
                    <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1c1c1c', marginBottom: 5 }}>
                      {order.pharmacyName || 'QuickMeds Order'}
                    </Text>
                    <Text style={{ fontSize: 13, color: '#666', marginBottom: 10 }}>Order #{order.id.slice(0,8)}</Text>
                    
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#e6f4ea', padding: 10, borderRadius: 8 }}>
                      <View>
                        <Text style={{ fontSize: 12, color: '#137333', fontWeight: 'bold' }}>STATUS</Text>
                        <Text style={{ fontSize: 14, color: '#0d652d', fontWeight: '900' }}>{order.displayStatus}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 12, color: '#137333', fontWeight: 'bold' }}>ETA</Text>
                        <Text style={{ fontSize: 14, color: '#0d652d', fontWeight: '900' }}>{order.displayEta} Mins</Text>
                      </View>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

    </View>
  )
}

export default SearchHeader;
const styles = StyleSheet.create({
  header: {
    paddingTop: StatusBar.currentHeight,
    borderStyle: 'solid',
    backgroundColor: '#ffffff',
    paddingBottom: 10
  },
  head_text: {
    flex: 1,
    paddingLeft: 20,
    fontSize: 28,
    color: Colors.light.primary,
    fontFamily: 'sora_sbold'
  },
  headerBackButton: {
    marginLeft: 10
  },
  searchbar: {
    flex: 1,
    height: 45,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.grey,
    marginTop: 15,
    marginEnd: 10,
    borderStyle: 'solid',
    borderRadius: 8,
    marginStart: 20,
    fontFamily: 'sora'
  },
  search_img: {
    width: 20,
    height: 20,
    tintColor: Colors.light.grey2,
    marginStart: 12
  },
  searchbar_txt: {
    flex: 1,
    paddingLeft: 10,
    paddingVertical: 0,
    fontSize: Platform.OS === 'android' ? 13 : 15,
    color: Colors.light.grey2,
    fontFamily: 'sora',
    alignSelf: 'center',
    textAlign: 'left',
    textAlignVertical: 'center',
    includeFontPadding: false,
    lineHeight: Platform.OS === 'android' ? 20 : 22,
  },
  camera_out: {
    marginTop: 15,
    marginEnd: 20,
    borderRadius: 8,
    width: 45,
    height: 45,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.light.primary
  },
  camera_img: {
    width: 30,
    height: 30,
    tintColor: '#fff'
  }
})