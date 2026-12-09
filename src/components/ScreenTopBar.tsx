import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { PALETTE } from '@/theme/tokens';

/** Barra de voltar para telas fora das abas. */
export function ScreenTopBar({ label, meta, fallback = '/(tabs)/lists' }: { label: string; meta?: string; fallback?: string }) {
  const router = useRouter();
  return (
    <View className="flex-row items-center justify-between mb-4">
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback as never))}
        hitSlop={10}
        className="flex-row items-center gap-2 py-1 pr-3"
        accessibilityRole="button"
        accessibilityLabel="Voltar"
      >
        <ArrowLeft size={16} color={PALETTE.signal[500]} />
        <Text className="font-mono-bold text-[11px] uppercase tracking-[1.4px] text-signal-500">{label}</Text>
      </Pressable>
      {meta ? <Text className="font-mono text-[10px] uppercase tracking-[1.5px] text-sage-400">{meta}</Text> : null}
    </View>
  );
}
