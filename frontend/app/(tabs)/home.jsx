import { StyleSheet, StatusBar, FlatList, View, Text, Image, TouchableOpacity, TextInput, Button, Alert, ScrollView } from 'react-native'
import React, { useEffect, useState } from 'react'
import PromotionalSlider from '../../components/PromotionalSlider';
import SearchHeader from '../../components/SearchHeader';
import { categories } from '../../constants/categories';
import ShopByCategory from '../../components/ShopByCategory';
import { Colors } from '../../constants/Colors';
import ProductGridCard from '../../components/ProductGridCard'
import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { ProductListSkeleton } from '../../components/SkeletonTemplates';

export default function Home() {
  const { currentUser, userData } = useAuth();

  //load featured products
  const [itemList, setitemList] = useState([]);
  const [itemList2, setitemList2] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getItems = async () => {
    try {
      setLoading(true);
      setitemList([]);
      setitemList2([]);

      const q1 = query(collection(db, 'medicines'), where('category', '==', 'Sports Nutrition'), limit(10));
      const snapshot = await getDocs(q1);
      snapshot.forEach((doc) => {
        setitemList(itemList => [...itemList, { id: doc.id, ...doc.data() }]);
      });

      const q2 = query(collection(db, 'medicines'), where('category', '==', 'Homeopathy Care'), limit(10));
      const snapshot2 = await getDocs(q2);
      snapshot2.forEach((doc) => {
        setitemList2(itemList2 => [...itemList2, { id: doc.id, ...doc.data() }]);
      });
    } catch (error) {
      console.error("Error fetching items:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView 
      style={{ backgroundColor: Colors.light.grey }}
      stickyHeaderIndices={[0]}
      showsVerticalScrollIndicator={false}
    >
      {/*Header*/}
      <SearchHeader />
      
      <View style={styles.container}>
        {/*Slider*/}
        <PromotionalSlider />

        {/*Shop By Category*/}
        <View style={shopByCatstyles.container}>
          <Text style={shopByCatstyles.headtxt}>Shop by Category</Text>
          <FlatList
            data={categories}
            keyExtractor={(item) => item.id.toString()}
            showsHorizontalScrollIndicator={false}
            scrollEnabled={false}
            numColumns={4}
            renderItem={({ item }) => <ShopByCategory categories={item} />}
            contentContainerStyle={{ gap: 10, padding: 5 }}
          />
        </View>

        {/*Recently Viewed*/}
        <View style={featured.container}>
          <Text style={featured.headtxt}>Homeopathy Care</Text>
          {loading ? (
            <ProductListSkeleton count={3} />
          ) : (
            <FlatList
              data={itemList2}
              keyExtractor={(item) => `homeopathy-${item.id}`}
              showsHorizontalScrollIndicator={false}
              horizontal
              renderItem={({ item }) => <ProductGridCard products={item} />}
              contentContainerStyle={{ gap: 15, padding: 10 }}
            />
          )}
        </View>

        {/* Featured */}
        <View style={featured.container}>
          <Text style={featured.headtxt}>Sports Nutrition</Text>
          {loading ? (
            <ProductListSkeleton count={3} />
          ) : (
            <FlatList
              data={itemList}
              keyExtractor={(item) => `sports-${item.id}`}
              showsHorizontalScrollIndicator={false}
              horizontal
              renderItem={({ item }) => <ProductGridCard products={item} />}
              contentContainerStyle={{ gap: 15, padding: 10 }}
            />
          )}
        </View>

        {/* User Information */}
        {currentUser && (
          <View style={{ padding: 10, backgroundColor: '#f0f9f6', borderRadius: 8, margin: 20, marginLeft: 18 }}>
            <Text style={{ fontWeight: 'bold' }}>Welcome, {userData?.name || currentUser.email.split('@')[0]}</Text>
            <Text>You are logged in as: {currentUser.email}</Text>
          </View>
        )}

      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white'
  }
});

const shopByCatstyles = StyleSheet.create({
  container: {
    paddingHorizontal: 10,
    backgroundColor: 'white'
  },
  headtxt: {
    paddingHorizontal: 10,
    paddingTop: 15,
    paddingBottom: 10,
    fontSize: 18,
    fontFamily: 'sora_sbold',
    color: "#1c1c1c"
  }
});

const featured = StyleSheet.create({
  container: {
    paddingHorizontal: 10,
    backgroundColor: 'white'
  },
  headtxt: {
    paddingHorizontal: 10,
    paddingTop: 15,
    paddingBottom: 10,
    fontSize: 18,
    fontFamily: 'sora_sbold',
    color: "#1c1c1c"
  }
});