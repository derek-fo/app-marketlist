import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Crosshair, MapPin } from 'lucide-react-native';
import { useAppSession } from '@/context/AppSessionContext';
import { useOrigin } from '@/context/LocationContext';
import { nearestSector } from '@/domain/geo';
import { PALETTE, PELOTAS_SECTORS } from '@/theme/tokens';

/** De onde as distâncias estão sendo medidas. Toque abre os ajustes. */
export function OriginBadge({ className = '' }: { className?: string }) {
  const router = useRouter();
  const { user } = useAppSession();
  const origin = useOrigin();
  const sector = PELOTAS_SECTORS.find((s) => s.id === user?.sector) ?? PELOTAS_SECTORS[0];
  const gps = origin.source === 'gps';
  const label = gps ? `GPS • perto de ${nearestSector(origin.position).label}` : `Bairro ${sector.label}`;

  return (
    <Pressable
      onPress={() => router.push('/(tabs)/settings')}
      accessibilityRole="button"
      accessibilityLabel={`Origem das distâncias: ${label}`}
      className={`flex-row items-center gap-1.5 self-start px-2 py-1 bg-carbon-950 border rounded-[2px] ${gps ? 'border-telemetry-ok/60' : 'border-carbon-700'} ${className}`}
    >
      {gps ? <Crosshair size={11} color={PALETTE.telemetry.ok} /> : <MapPin size={11} color={PALETTE.sage[300]} />}
      <Text className={`font-mono-bold text-[9px] tracking-[1px] uppercase ${gps ? 'text-telemetry-ok' : 'text-sage-300'}`}>
        Origem: {label}
      </Text>
      {origin.fallbackReason ? (
        <View className="flex-row items-center">
          <Text className="font-mono text-[9px] text-telemetry-warn"> • GPS: {origin.fallbackReason}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
