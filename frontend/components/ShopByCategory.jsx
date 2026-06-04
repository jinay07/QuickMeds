import { StyleSheet, Text, Image } from 'react-native';
import React from 'react';
import { useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';

const images = {
  "1": require("../assets/images/category_icons/sports_nutrition.png"),
  "2": require("../assets/images/category_icons/homeopathy_care.png"),
  "3": require("../assets/images/category_icons/skin_care.png"),
  "4": require("../assets/images/category_icons/health_foods.png"),
  "5": require("../assets/images/category_icons/fitness_supplements.png"),
  "6": require("../assets/images/category_icons/diabetic_care.png"),
  "7": require("../assets/images/category_icons/ayurvedic_products.png"),
  "8": require("../assets/images/category_icons/medicines.png")
};

const ShopByCategory = ({categories}) => {
  const router = useRouter();

  return (
    <TouchableOpacity 
      onPress={() => router.push({
        pathname: '/categoryDetails',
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

export default ShopByCategory;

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