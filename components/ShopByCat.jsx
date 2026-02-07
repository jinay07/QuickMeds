import { StyleSheet, Text, Image } from 'react-native';
import React from 'react';
import { useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';

const images = {
  "1": require("../assets/images/cat/1.png"),
  "2": require("../assets/images/cat/2.png"),
  "3": require("../assets/images/cat/3.png"),
  "4": require("../assets/images/cat/4.png"),
  "5": require("../assets/images/cat/5.png"),
  "6": require("../assets/images/cat/6.png"),
  "7": require("../assets/images/cat/7.png"),
  "8": require("../assets/images/cat/8.png")
};

const ShopByCat = ({categories}) => {
  const router = useRouter();

  return (
    <TouchableOpacity 
      onPress={() => router.push({
        pathname: '/catDetail',
  params: {
  name: categories.name
}
      })} 
      style={styles.container
}
    >
      <Image source={images[categories.id]} style={styles.image} />
      <Text style={styles.name}>{categories.name}</Text>
    </TouchableOpacity>
  );
};

export default ShopByCat;

const styles = StyleSheet.create({
  container: {
  backgroundColor: 'white',
  flex: 1,
  maxWidth: '25%',
  paddingHorizontal: 10
},
  image: {
  width: "100%",
  height: undefined,
  aspectRatio: 1,
  borderRadius: 10,
  borderWidth: 0.75,
  borderColor: "#c7c7c7"
},
  name: {
  marginTop: 5,
  fontFamily: 'sora',
  fontSize: 10,
  textAlign: 'center'
}
});