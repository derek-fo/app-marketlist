import React from 'react';
import { Stack } from 'expo-router';
import { PALETTE } from '@/theme/tokens';

export default function TripLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: PALETTE.carbon[900] },
      }}
    />
  );
}
