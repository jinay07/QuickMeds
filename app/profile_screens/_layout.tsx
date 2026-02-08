import { Stack } from 'expo-router';
import React from 'react';

export default function ProfileLayout() {
    return (
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Orders" />
            <Stack.Screen name="SavedForLater" />
            <Stack.Screen name="AddAddress" />
            <Stack.Screen name="ManageAddress" />
            <Stack.Screen name="Edit" />
            <Stack.Screen name="Legal" />
            <Stack.Screen name="Notifications" />
            <Stack.Screen name="NeedHelp" />
            <Stack.Screen name="Prescriptions" />
            <Stack.Screen name="ReferAndEarn" />
            <Stack.Screen name="SetRefund" />
            <Stack.Screen name="Wallet" />
        </Stack>
    );
}
