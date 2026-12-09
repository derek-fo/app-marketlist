import React from 'react';
import { Stack } from 'expo-router';
import { PALETTE } from '@/theme/tokens';

export default function ListLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: PALETTE.carbon[900] },
      }}
    />
  );
}
