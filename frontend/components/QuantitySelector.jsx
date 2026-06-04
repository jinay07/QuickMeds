import {StyleSheet, View, Text, TouchableOpacity,Image } from 'react-native'
import React from 'react'
import { useState } from 'react';
import { Colors } from '../constants/Colors'

;const Quantity = ({ count, onCountChange }) => {
  const incCount = () =>{
    if(count < 10){
      onCountChange(count+1)
    }
  }
  const decCount = () =>{
    if(count > 1){
      onCountChange(count-1)
    }
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.minusButton} onPress={decCount}>
        <Image style={styles.minusImage} source={require("../assets/images/minus.png")} />
      </TouchableOpacity>
      <Text style={styles.counterText}>{count}</Text>
      <TouchableOpacity style={styles.plusButton} onPress={incCount}>
        <Image style={styles.plusImage} source={require("../assets/images/plus.png")} />
      </TouchableOpacity>
    </View>
  )
}

export default Quantity;
const styles = StyleSheet.create({
  container: {
  alignSelf: 'center',
  flexDirection:'row',
  marginEnd: 16},
  counterText: {
  width:45,
  fontFamily: 'sora',
  fontSize: 22,
  textAlign:'center',
  borderWidth: 0,
  borderColor: '#c0c0c0'},
  plusImage: {
  width: 15,
  height: 15,
  tintColor: Colors.light.primary},
  plusButton: {
  padding: 8,
  borderStyle: 'solid',
  borderWidth: 1,
  borderColor: '#c0c0c0',
  borderRadius:10},
  minusImage: {
  width: 15,
  height: 15,
  tintColor: Colors.light.primary},
  minusButton: {
  padding: 8,
  borderStyle: 'solid',
  borderWidth: 1,
  borderColor: '#c0c0c0',
  borderRadius:10}});