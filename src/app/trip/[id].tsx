import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Database, ListChecks, QrCode, Trash2 } from 'lucide-react-native';
import { CyberButton, CyberPanel, SectionHeader } from '@/components/ui';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { useShopping } from '@/context/ShoppingContext';
import { useTrip } from '@/context/TripContext';
import { tripTotals } from '@/domain/trip';
import { formatBRL } from '@/domain/units';
import { PALETTE } from '@/theme/tokens';

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export default function TripSummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { getTrip, removeTrip } = useTrip();
  const { getList } = useShopping();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const trip = getTrip(id);

  if (!trip || !trip.finishedAt) {
    return (
      <SafeAreaView className="flex-1 bg-carbon-900 px-5 pt-4">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label="Voltar" />
          <Text className="font-mono text-sm text-sage-300">Compra não encontrada.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const totals = tripTotals(trip);
  const diff = totals.expectedForTaken - totals.spent;
  const listExists = !!getList(trip.listId);
  const taken = trip.lines.filter((l) => l.status === 'taken');
  const notTaken = trip.lines.filter((l) => l.status !== 'taken');

  function onDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    removeTrip(trip!.id);
    router.replace('/(tabs)/lists');
  }

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label="Listas" meta="MOD.05 // RESUMO" />
          <SectionHeader
            overline="Compra finalizada"
            rightMeta={fmtDate(trip.finishedAt)}
            title={trip.storeName}
            subtitle={`Lista ${trip.listName}`}
          />

          <CyberPanel variant="orange" showStripes code="TOTAL" tag="Gasto" className="mb-4">
            <Text className="font-display text-4xl text-carbon-950 tracking-tighter">{formatBRL(totals.spent)}</Text>
            <Text className="font-mono-bold text-[11px] text-carbon-950 mt-1">
              {Math.abs(diff) < 0.01
                ? 'EXATAMENTE O ESPERADO'
                : diff > 0
                  ? `${formatBRL(diff)} ABAIXO DO ESPERADO`
                  : `${formatBRL(-diff)} ACIMA DO ESPERADO`}
            </Text>
            {trip.budget ? (
              <Text className="font-mono text-[10px] text-carbon-950/85 mt-1">
                Orçamento {formatBRL(trip.budget)} •{' '}
                {totals.spent > trip.budget ? `estourou ${formatBRL(totals.spent - trip.budget)}` : `sobrou ${formatBRL(trip.budget - totals.spent)}`}
              </Text>
            ) : null}
          </CyberPanel>

          <View className="flex-row gap-2 mb-5">
            {[
              { label: 'Pegos', value: totals.taken },
              { label: 'Não pegos', value: totals.missing + totals.pending },
              { label: 'Preços gravados', value: trip.recordedPrices ?? 0 },
            ].map((c) => (
              <View key={c.label} className="flex-1 bg-carbon-950 border border-carbon-700 rounded-xs px-2.5 py-2">
                <Text className="font-mono text-[9px] uppercase tracking-[1px] text-sage-500">{c.label}</Text>
                <Text className="font-display text-xl text-sage-100">{c.value}</Text>
              </View>
            ))}
          </View>

          {(trip.recordedPrices ?? 0) + (trip.rejectedPrices ?? 0) > 0 && (
            <View className="flex-row gap-2 bg-carbon-850 border border-carbon-700 rounded-xs px-3.5 py-2.5 mb-5">
              <Database size={14} color={PALETTE.sage[300]} />
              <Text className="font-sans text-xs text-sage-300 flex-1 leading-relaxed">
                {trip.recordedPrices} preço(s) de gôndola entraram na base de {trip.storeName}.
                {trip.rejectedPrices
                  ? trip.rejectedPrices === 1
                    ? ' 1 ficou de fora por estar muito longe da mediana da cidade (quarentena).'
                    : ` ${trip.rejectedPrices} ficaram de fora por estarem muito longe da mediana da cidade (quarentena).`
                  : ''}
              </Text>
            </View>
          )}

          <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-2">Itens</Text>
          <View className="bg-carbon-850 border border-carbon-700 rounded-xs mb-5">
            {taken.map((l) => (
              <View key={l.id} className="px-3 py-2 flex-row items-center border-b border-carbon-700/70">
                <View className="flex-1 pr-2">
                  <Text className="font-sans text-xs text-sage-100" numberOfLines={1}>
                    {l.label}
                  </Text>
                  <Text className="font-mono text-[10px] text-sage-400" numberOfLines={1}>
                    {l.packs} × {formatBRL(l.paidPrice ?? 0)} • {l.productName}
                  </Text>
                </View>
                <Text className="font-mono-bold text-[11px] text-sage-200">{formatBRL((l.paidPrice ?? 0) * l.packs)}</Text>
              </View>
            ))}
            {notTaken.map((l) => (
              <View key={l.id} className="px-3 py-2 flex-row items-center border-b border-carbon-700/70">
                <Text className="font-sans text-xs text-sage-500 flex-1" numberOfLines={1}>
                  {l.label}
                </Text>
                <Text className="font-mono text-[10px] text-telemetry-warn">NÃO PEGO</Text>
              </View>
            ))}
          </View>

          <View className="gap-2.5">
            <CyberButton
              label="Ler a NFC-e desta compra"
              sublabel="Preços oficiais da nota + economia"
              icon={<QrCode size={16} color={PALETTE.carbon[950]} />}
              onPress={() => router.push('/nfce/scan')}
            />
            {listExists && (
              <CyberButton
                label="Voltar à lista"
                variant="outline"
                icon={<ListChecks size={16} color={PALETTE.sage[200]} />}
                onPress={() => router.replace({ pathname: '/list/[id]', params: { id: trip.listId } })}
              />
            )}
            <CyberButton
              label={confirmDelete ? 'Tocar de novo para excluir' : 'Excluir do histórico'}
              sublabel="Remove também os preços que ela gravou"
              variant="danger"
              icon={<Trash2 size={16} color={PALETTE.telemetry.alert} />}
              onPress={onDelete}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
