import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';

interface NavigationProps {
  navigation: {
    goBack: () => void;
  };
}

const LegalContainer: React.FC<NavigationProps> = ({ navigation }) => {
  return (
    <View style={styles.mainContainer}>
      <View style={styles.headerContainer}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <MaterialIcons name="keyboard-arrow-left" size={30} color="#646b70" />
        </TouchableOpacity>
        <Text style={styles.title}>Legal</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.listContainer}>
        {/* Terms & Conditions */}
        <TouchableOpacity style={styles.listItem} onPress={() => alert('Terms & Conditions')} activeOpacity={0.7}>
          <MaterialCommunityIcons name="file-document-outline" size={30} color="#2fd0a4" />
          <Text style={styles.listText}>Terms & Conditions</Text>
          <MaterialIcons name="keyboard-arrow-right" size={24} color="#646b70" />
        </TouchableOpacity>

        {/* Privacy Policy */}
        <TouchableOpacity style={styles.listItem} onPress={() => alert('Privacy Policy')} activeOpacity={0.7}>
          <MaterialCommunityIcons name="lock-outline" size={30} color="#2fd0a4" />
          <Text style={styles.listText}>Privacy Policy</Text>
          <MaterialIcons name="keyboard-arrow-right" size={24} color="#646b70" />
        </TouchableOpacity>

        {/* Customer Support Policy */}
        <TouchableOpacity style={styles.listItem} onPress={() => alert('Customer Support Policy')} activeOpacity={0.7}>
          <MaterialCommunityIcons name="account-outline" size={30} color="#2fd0a4" />
          <Text style={styles.listText}>Customer Support Policy</Text>
          <MaterialIcons name="keyboard-arrow-right" size={24} color="#646b70" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: '#eee', // Background color matching the UI in the image
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 11,
    backgroundColor: '#fff',
  },
  backButton: {
    width: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
    marginTop: 50,
    marginLeft: -5,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#646b70',
    marginTop: 50,
  },
  placeholder: {
    width: 35,
  },
  listContainer: {
    paddingHorizontal: 12,
    marginTop: 10,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 15,
  },
  listText: {
    flex: 1,
    fontSize: 16,
    color: '#646b70',
    marginLeft: 10,
  },
});

export default LegalContainer;
