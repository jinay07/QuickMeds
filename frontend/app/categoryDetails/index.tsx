import { View, FlatList, ActivityIndicator, StyleSheet, Text, Platform } from 'react-native';
import React, { useState, useEffect } from 'react';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../services/firebase';
import ProductRowCard from '../../components/ProductRowCard';
import BackButton from '../../components/BackButton';
import { Colors } from '../../constants/Colors';

interface Product {
  id: string;
  [key: string]: any;
}

const CatDetail: React.FC = () => {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const navigation = useNavigation();
  const [itemList, setItemList] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    navigation.setOptions &&
      navigation.setOptions({
        headerTitle: name,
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
        headerLeft: () => <BackButton customStyle={styles.headerBackButton} />,
        headerLeftContainerStyle: {
          paddingLeft: 15,
        },
        headerTitleAlign: 'center',
      });
    getItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const getItems = async () => {
    setItemList([]);
    try {
      if (!name) {
        setLoading(false);
        return;
      }

      const cleanName = name.toString().trim();
      let items: Product[] = [];

      // Strategy 1: Subcollection path (products/categories/[CategoryName])
      // This matches the pattern seen in home.jsx
      try {
        const subCollRef = collection(db, 'medicines', 'categories', cleanName);
        const subCollSnapshot = await getDocs(subCollRef);
        items = subCollSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      } catch (e) {
        console.log("Subcollection fetch failed", e);
      }

      // Strategy 2: Category query on root (products collection where category == Name)
      // This covers the flattened database structure case
      if (items.length === 0) {
        try {
          const q = query(collection(db, 'medicines'), where('category', '==', cleanName));
          const querySnapshot = await getDocs(q);
          const queryItems = querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
          items = [...items, ...queryItems];
        } catch (e) {
          console.log("Root collection query failed", e);
        }
      }

      setItemList(items);
    } catch (error) {
      console.error("Error fetching category items:", error);
      setItemList([]);
    }
    setLoading(false);
  };

  if (loading) {
    return <ActivityIndicator size="large" color={Colors.light.primary} style={styles.loading} />;
  }
  if (itemList.length === 0) {
    return (
      <View style={styles.emptymsg_container}>
        <Text style={styles.emptymsg}>No products found in {name}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={itemList}
        renderItem={({ item }) => <ProductRowCard products={item} />}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
      />
    </View>
  );
};

export default CatDetail;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  listContainer: {
    paddingVertical: 10,
  },
  headerBackButton: {
    marginLeft: 0,
    paddingHorizontal: 0,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptymsg_container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptymsg: {
    color: 'black',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    fontSize: 14,
    fontFamily: 'sora',
  },
});