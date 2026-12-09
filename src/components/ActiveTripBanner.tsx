import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, ShoppingCart } from 'lucide-react-native';
import { useTrip } from '@/context/TripContext';
import { tripTotals } from '@/domain/trip';
import { formatBRL } from '@/domain/units';
import { PALETTE } from '@/theme/tokens';

/** Atalho para a compra em andamento. Com `listId`, só aparece se a compra for dessa lista. */
export function ActiveTripBanner({ listId, className = '' }: { listId?: string; className?: string }) {
  const router = useRouter();
  const { active } = useTrip();
  if (!active || (listId && active.listId !== listId)) return null;
  const totals = tripTotals(active);
  return (
    <Pressable
      onPress={() => router.push('/trip')}
      accessibilityRole="button"
      className={`flex-row items-center gap-2.5 bg-signal-950 border border-signal-500 rounded-xs px-3.5 py-2.5 active:bg-signal-900 ${className}`}
    >
      <ShoppingCart size={16} color={PALETTE.signal[500]} />
      <View className="flex-1">
        <Text className="font-mono-bold text-[10px] uppercase tracking-[1.2px] text-signal-500">Compra em andamento</Text>
        <Text className="font-sans text-xs text-sage-200" numberOfLines={1}>
          {active.storeName} • {totals.taken}/{active.lines.length} itens • {formatBRL(totals.spent)}
        </Text>
      </View>
      <ChevronRight size={16} color={PALETTE.signal[500]} />
    </Pressable>
  );
}
