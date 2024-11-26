import { View, Text } from 'react-native'
import React from 'react'

export default function home() {
  return (
    <View style={{ justifyContent: 'center' , 
      alignItems: 'center',
      flex: 1,
    }}>
      <Text style={{ fontFamily: "sora" }}>Home</Text>
    </View>
  )
}