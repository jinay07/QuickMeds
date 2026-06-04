import { Stack } from 'expo-router';
import React from 'react';

export default function ProfileLayout() {
    return (
        <Stack screenOptions={{ headerShown: true }}>
            <Stack.Screen name="Orders" options={{ title: 'Orders' }} />
            <Stack.Screen name="SavedForLater" options={{ title: 'Saved For Later' }} />
            <Stack.Screen name="AddAddress" options={{ title: 'Add Address' }} />
            <Stack.Screen name="ManageAddress" options={{ title: 'Manage Address' }} />
            <Stack.Screen name="Edit" options={{ title: 'Edit Profile' }} />
            <Stack.Screen name="Legal" options={{ title: 'Legal Information' }} />
            <Stack.Screen name="Notifications" options={{ title: 'Notifications' }} />
            <Stack.Screen name="NeedHelp" options={{ title: 'Need Help' }} />
            <Stack.Screen name="Prescriptions" options={{ title: 'My Prescriptions' }} />
            <Stack.Screen name="ReferAndEarn" options={{ title: 'Refer & Earn' }} />
            <Stack.Screen name="SetRefund" options={{ title: 'Set Refund' }} />
            <Stack.Screen name="Wallet" options={{ title: 'My Wallet' }} />
        </Stack>
    );
}
