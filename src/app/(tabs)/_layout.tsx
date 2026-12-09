import React from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { ListChecks, Radar, ReceiptText, SlidersHorizontal, UserSquare2 } from 'lucide-react-native';
import { PALETTE } from '@/theme/tokens';
import { useShopping } from '@/context/ShoppingContext';

export default function TabsLayout() {
  const { alerts } = useShopping();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: PALETTE.signal[500],
        tabBarInactiveTintColor: PALETTE.sage[400],
        tabBarStyle: {
          backgroundColor: PALETTE.carbon[950],
          borderTopColor: PALETTE.carbon[700],
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 86 : 74,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 12,
        },
        tabBarLabelStyle: {
          fontFamily: 'JetBrainsMono_700Bold',
          fontSize: 10,
          lineHeight: 14,
          letterSpacing: 1.4,
          textTransform: 'uppercase',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Radar',
          tabBarBadge: alerts.length ? alerts.length : undefined,
          tabBarBadgeStyle: { backgroundColor: PALETTE.signal[500], color: PALETTE.carbon[950], fontSize: 10 },
          tabBarIcon: ({ color, size }) => <Radar color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="lists"
        options={{
          title: 'Listas',
          tabBarIcon: ({ color, size }) => <ListChecks color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="receipts"
        options={{
          title: 'Notas',
          tabBarIcon: ({ color, size }) => <ReceiptText color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <UserSquare2 color={color} size={size - 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color, size }) => (
            <SlidersHorizontal color={color} size={size - 2} />
          ),
        }}
      />
    </Tabs>
  );
}
