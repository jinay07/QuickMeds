import { StyleSheet, StatusBar, View, Text, Image, TouchableOpacity, TextInput, Button, Alert, Platform, Modal, ScrollView, Animated } from 'react-native'
import { Colors } from '../constants/Colors'
import React, { useState, useEffect } from 'react'
import { useRouter } from 'expo-router';
import BackButton from './BackButton';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../services/firebase';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

const SearchHeader = ({ showBackButton = false, title }) => {
  const [cartCount, setCartCount] = useState(3); // Dynamic cart count
  const router = useRouter();

  const { currentUser } = useAuth();
  const [defaultAddress, setDefaultAddress] = useState(null);

  useEffect(() => {
    if (!currentUser) return;
    
    const addressRef = collection(db, 'customers', currentUser.uid, 'addresses');
    const unsubscribeAddress = onSnapshot(addressRef, (snapshot) => {
      if (!snapshot.empty) {
        const defaultDoc = snapshot.docs.find(doc => doc.data().isDefault);
        if (defaultDoc) {
          setDefaultAddress(defaultDoc.data());
        } else {
          setDefaultAddress(snapshot.docs[0].data());
        }
      } else {
        setDefaultAddress(null);
      }
    }, (error) => {
      console.log('Error fetching address for header:', error);
    });
    
    return () => unsubscribeAddress();
  }, [currentUser]);

  const [activeOrders, setActiveOrders] = useState([]);
  const [trackingModalVisible, setTrackingModalVisible] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [hasTappedBadge, setHasTappedBadge] = useState(false);
  const slideAnim = useState(new Animated.Value(300))[0];
  const pulseAnim = useState(new Animated.Value(1))[0];
  const chevronAnim = useState(new Animated.Value(0))[0];

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  // Pulse animation — stops once user taps the badge; resets when a new order comes in
  useEffect(() => {
    setHasTappedBadge(false); // new order count → show hint again
  }, [processedOrders?.length]);

  useEffect(() => {
    if (processedOrders && processedOrders.length > 0 && !hasTappedBadge) {
      // Scale pulse on the whole badge
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.04, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.delay(2000),
        ])
      );
      // Chevron nudge — bounces down 3px to signal "tap to expand"
      const chevron = Animated.loop(
        Animated.sequence([
          Animated.timing(chevronAnim, { toValue: 3, duration: 400, useNativeDriver: true }),
          Animated.timing(chevronAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
          Animated.delay(2200),
        ])
      );
      pulse.start();
      chevron.start();
      return () => { pulse.stop(); chevron.stop(); };
    } else {
      pulseAnim.setValue(1);
      chevronAnim.setValue(0);
    }
  }, [processedOrders?.length, hasTappedBadge]);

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
    
    let displayEta = '';
    const elapsed = Math.max(0, now - createdAt);
    const totalDuration = Math.max(60000, estimatedDelivery - createdAt);
    const fractionRemaining = Math.max(0, 1 - (elapsed / totalDuration));

    // Compute original display status
    let displayStatus = data.status;
    if (data.status !== 'Delivered' && data.status !== 'Cancelled') {
        if (elapsed >= totalDuration) displayStatus = 'Delivered';
        else if (elapsed >= totalDuration * 0.60) displayStatus = 'Out for Delivery';
        else if (elapsed >= totalDuration * 0.35) displayStatus = 'Dispatched';
        else if (elapsed >= totalDuration * 0.20) displayStatus = 'Packed';
        else if (elapsed >= totalDuration * 0.05) displayStatus = 'Confirmed by Store';
        else displayStatus = 'Order Placed';
    }

    const remainingMs = Math.max(0, estimatedDelivery - now);
    const remainingMins = Math.ceil(remainingMs / 60000);

    if (displayStatus === 'Delivered') {
        displayEta = 'Delivered!';
    } else if (data.deliveryWindow && data.deliveryWindow.formatted) {
        const timeRangeOnly = data.deliveryWindow.formatted.split(' (')[0]; 
        const match = data.deliveryWindow.formatted.match(/\((\d+) mins\)/);
        const originalMins = match ? parseInt(match[1], 10) : 0;
        
        // Scale original mins by the fraction so it ticks down over the full duration
        const currentMins = match ? Math.ceil(originalMins * fractionRemaining) : remainingMins;

        if (currentMins <= 0) {
            displayEta = 'Arriving now';
        } else {
            displayEta = `${timeRangeOnly} (${currentMins} mins)`;
        }
    } else if (remainingMins <= 0) {
        displayEta = 'Arriving now';
    } else if (remainingMins === 1) {
        displayEta = '1 min away';
    } else {
        displayEta = `${remainingMins} mins away`;
    }

    return {
        ...data,
        displayStatus,
        displayEta,
        deliveredAt: createdAt + totalDuration
    };
  }).filter(o => {
      if (o.displayStatus === 'Cancelled') {
          const updatedAtTime = o.cancelledAt?.toDate ? o.cancelledAt.toDate().getTime() : 
            (o.updatedAt?.toDate ? o.updatedAt.toDate().getTime() : 
              (o.updatedAt ? new Date(o.updatedAt).getTime() : 0));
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
    <SafeAreaView edges={['top']} style={{ backgroundColor: '#ffffff' }}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginRight: 17 }} >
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
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#1c1c1c', flexShrink: 1 }} numberOfLines={1}>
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
            <Animated.View style={{ transform: [{ scale: pulseAnim }], flexShrink: 1, maxWidth: '55%', marginLeft: 8 }}>
             <TouchableOpacity 
                 activeOpacity={0.7}
                 onPress={() => {
                     if (processedOrders.length > 0) {
                         setHasTappedBadge(true);
                         setTrackingModalVisible(true);
                     }
                 }}
                 style={{ 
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
                         processedOrders[0].displayStatus === 'Cancelled' ? 'ORDER CANCELLED' :
                        processedOrders[0].displayStatus === 'Order Placed' ? 'WE GOT YOUR REQUEST' :
                        processedOrders[0].displayStatus === 'Confirmed by Store' ? 'PREPARING WITH CARE' :
                        processedOrders[0].displayStatus === 'Packed' ? 'PACKED WITH LOVE 💚' :
                        processedOrders[0].displayStatus === 'Dispatched' ? 'HEALING ON THE WAY' :
                        processedOrders[0].displayStatus === 'Out for Delivery' ? 'ALMOST THERE, STAY STRONG' :
                        processedOrders[0].displayStatus.toUpperCase()}
                     </Text>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: processedOrders[0].displayStatus === 'Cancelled' ? '#dc2626' : '#059669' }} numberOfLines={1}>
                        {processedOrders[0].displayStatus === 'Delivered' 
                            ? 'Reached On Time!'
                            : processedOrders[0].displayStatus === 'Cancelled'
                            ? 'Refund initiated if paid'
                            : processedOrders[0].displayEta}
                      </Text>
                    </>
                  ) : (
                   <>
                     <Text style={{ fontSize: 9, fontWeight: '800', color: '#047857', marginBottom: 1 }} numberOfLines={1}>HEALING IS ON THE WAY</Text>
                     <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#059669' }} numberOfLines={1}>
                       {processedOrders.every(o => o.displayStatus === 'Delivered') 
                           ? 'All Orders Delivered!' 
                           : `${processedOrders.filter(o => o.displayStatus !== 'Delivered')[0]?.displayEta || ''} • ${processedOrders.length} Orders`}
                     </Text>
                   </>
                 )}
               </View>
               {/* Chevron-down tap hint — only shown when there are active orders */}
                {processedOrders.length > 0 && (
                  <Animated.View style={{ transform: [{ translateY: chevronAnim }], paddingLeft: 2, justifyContent: 'center' }}>
                    <Ionicons name="chevron-down" size={12} color="#059669" />
                  </Animated.View>
                )}
             </TouchableOpacity>
            </Animated.View>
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
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} activeOpacity={1} onPress={() => setTrackingModalVisible(false)}>
          <Animated.View style={{ backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 12, paddingBottom: 32, paddingHorizontal: 20, maxHeight: '85%', transform: [{ translateY: slideAnim }] }}>
            <TouchableOpacity activeOpacity={1}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <View>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: '#111' }}>Live Tracking</Text>
                  <Text style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>{processedOrders.length} active {processedOrders.length === 1 ? 'order' : 'orders'}</Text>
                </View>
                <TouchableOpacity onPress={() => setTrackingModalVisible(false)} style={{ padding: 6, backgroundColor: '#f3f4f6', borderRadius: 20 }}>
                  <Ionicons name="close" size={18} color="#555" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {processedOrders.map(order => {
                  const STATUSES = ['Order Placed', 'Confirmed by Store', 'Packed', 'Dispatched', 'Out for Delivery', 'Delivered'];
                  const activeIdx = STATUSES.indexOf(order.displayStatus);
                  const isCancelled = order.displayStatus === 'Cancelled';
                  const accentColor = isCancelled ? '#dc2626' : '#059669';
                  const accentBg = isCancelled ? '#fef2f2' : '#f0fdf4';

                  return (
                    <View key={order.id} style={{ backgroundColor: '#fafafa', borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: '#f0f0f0', overflow: 'hidden' }}>
                      {/* Card Header */}
                      <View style={{ padding: 14, paddingBottom: 10 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 2 }} numberOfLines={1}>
                              {order.pharmacyName || 'QuickMeds Pharmacy'}
                            </Text>
                            <Text style={{ fontSize: 11, color: '#9ca3af' }}>Order #{order.id.slice(0, 8).toUpperCase()}</Text>
                          </View>
                          {/* Countdown pill */}
                          <View style={{ backgroundColor: accentBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, marginLeft: 8 }}>
                            <Text style={{ fontSize: 12, fontWeight: '600', color: accentColor }}>{order.displayEta}</Text>
                          </View>
                        </View>
                      </View>

                      {/* Divider */}
                      <View style={{ height: 1, backgroundColor: '#f0f0f0' }} />

                      {/* Status section */}
                      <View style={{ padding: 14 }}>
                        {isCancelled ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Ionicons name="close-circle" size={18} color="#dc2626" />
                            <Text style={{ fontSize: 13, fontWeight: '500', color: '#dc2626' }}>Order Cancelled</Text>
                          </View>
                        ) : (
                          <>
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                              {STATUSES.map((s, i) => {
                                const done = activeIdx > i;
                                const active = activeIdx === i;
                                return (
                                  <React.Fragment key={s}>
                                    <View style={{
                                      width: active ? 10 : 8, height: active ? 10 : 8,
                                      borderRadius: 5,
                                      backgroundColor: done || active ? '#059669' : '#d1d5db',
                                      borderWidth: active ? 2 : 0,
                                      borderColor: active ? '#bbf7d0' : 'transparent'
                                    }} />
                                    {i < STATUSES.length - 1 && (
                                      <View style={{ flex: 1, height: 2, backgroundColor: done ? '#059669' : '#d1d5db', marginHorizontal: 3 }} />
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </View>
                            <Text style={{ fontSize: 12, fontWeight: '500', color: '#059669' }}>{order.displayStatus}</Text>
                          </>
                        )}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

    </View>
    </SafeAreaView>
  )
}

export default SearchHeader;
const styles = StyleSheet.create({
  header: {
    paddingTop: 15,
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