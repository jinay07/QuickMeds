import { StyleSheet, StatusBar, View, Text, Image, TouchableOpacity, TextInput, Button, Alert, Platform } from 'react-native'
import { Colors } from '../constants/Colors'
import React, { useState, useEffect } from 'react'
import { useRouter } from 'expo-router';
import CartIcon from './CartIcon';
import BackButton from './BackButton';

const Header = ({ showBackButton = false, title }) => {
  const [cartCount, setCartCount] = useState(3); // Dynamic cart count
  const [headerPadding, setHeaderPadding] = useState(Platform.OS === 'ios' ? 70 : 0);

  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'android') {
      const padding = StatusBar.currentHeight ? StatusBar.currentHeight + 5 : 0;
      setHeaderPadding(padding);
    }
  }, []);

  const myfunc = () => {
    Alert.alert("Added to Cart", "Item successfully added to cart", [{ text: "Cancel" }, { text: "Ok" }])
  }

  return (
    <View style={styles.header}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingTop: headerPadding, marginRight: 17 }} >
        {showBackButton ? (
          <BackButton customStyle={styles.headerBackButton} />
        ) : null}
        <Text style={styles.head_text}>{title || "QuickMeds"}</Text>
        <TouchableOpacity style={{ marginRight: -5 }}>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <CartIcon
              imgWidth={25}
              imgHeight={25}
              colors={Colors.light.primary}
            />
          </View>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }} >
        <TouchableOpacity style={styles.searchbar} onPress={() => {
          router.push({
            pathname: "/search"
          })
        }}>
          <Image style={styles.search_img} source={require("../assets/images/search.png")} />
          <Text style={styles.searchbar_txt}>Search a Medicine</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push({
          pathname: '/camera'
        })}>
          <View style={styles.camera_out}>
            <Image style={styles.camera_img} source={require("../assets/images/scan.png")} />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  )
}

export default Header;
const styles = StyleSheet.create({
  header: {
    paddingTop: StatusBar.currentHeight,
    borderStyle: 'solid'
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
    paddingVertical: 8,
    paddingLeft: 16,
    fontSize: Platform.OS === 'android' ? 12 : 16,
    color: Colors.light.grey2,
    fontFamily: 'sora',
    alignSelf: 'center',
    textAlign: 'left',
    textAlignVertical: Platform.OS === 'android' ? 'center' : 'auto',
    includeFontPadding: Platform.OS === 'android' ? false : true,
    lineHeight: Platform.OS === 'android' ? 18 : undefined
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