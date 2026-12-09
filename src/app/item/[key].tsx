import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Clock, ListPlus, TrendingDown, TrendingUp } from 'lucide-react-native';
import { CyberPanel, SectionHeader } from '@/components/ui';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { PriceChart } from '@/components/PriceChart';
import { useAppSession } from '@/context/AppSessionContext';
import { useShopping } from '@/context/ShoppingContext';
import { CATEGORIES, getGeneric } from '@/domain/catalog';
import { formatKm } from '@/domain/geo';
import { useOrigin } from '@/context/LocationContext';
import { currentQuotes, priceSeries, weeklyTrend, HISTORY_DAYS } from '@/domain/history';
import { allStores } from '@/domain/stores';
import { formatBRL, refUnitLabel } from '@/domain/units';
import { PALETTE } from '@/theme/tokens';

export default function ItemHistoryScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { settings } = useAppSession();
  const { observations, priceIndex, lists, addItem } = useShopping();
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const generic = getGeneric(key);
  const { position: origin } = useOrigin();

  const points = useMemo(() => (generic ? priceSeries(generic.key, observations, priceIndex) : []), [generic, observations, priceIndex]);
  const trend = useMemo(() => weeklyTrend(points), [points]);
  const quotes = useMemo(
    () => (generic ? currentQuotes(generic.key, allStores(), priceIndex, origin) : []),
    [generic, priceIndex, origin]
  );

  if (!generic) {
    return (
      <SafeAreaView className="flex-1 bg-carbon-900 px-5 pt-4">
        <ScreenTopBar label="Voltar" />
        <Text className="font-mono text-sm text-sage-300">Item não encontrado.</Text>
      </SafeAreaView>
    );
  }

  const unit = refUnitLabel(generic.refUnit);
  const inRadius = quotes.filter((q) => q.distanceKm <= settings.searchRadiusKm);
  const best = inRadius[0];

  function addTo(listId: string, listName: string) {
    const res = addItem(listId, { kind: 'generic', genericKey: generic!.key });
    setNotice(res.ok ? { text: `Adicionado em "${listName}"` } : { text: res.error, error: true });
    setTimeout(() => setNotice(null), 2500);
  }

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label="Voltar" meta="HIST // PREÇO" />
          <SectionHeader
            overline={CATEGORIES[generic.category].label}
            rightMeta={`R$${unit.toUpperCase()}`}
            title={generic.label}
            subtitle={`${quotes.length} mercados com preço • ${inRadius.length} no seu raio de ${settings.searchRadiusKm} km`}
          />

          {/* Melhor no raio + tendência */}
          <CyberPanel variant="orange" showStripes code="BEST" tag="Melhor no raio" className="mb-4">
            {best ? (
              <>
                <Text className="font-display text-3xl text-carbon-950 tracking-tight">
                  {formatBRL(best.unitPrice)}
                  <Text className="font-mono-bold text-sm">{unit}</Text>
                </Text>
                <Text className="font-mono text-[10px] text-carbon-950/85 mt-1" numberOfLines={2}>
                  {best.store.name} • {best.product.name} por {formatBRL(best.quote.price)} • {formatKm(best.distanceKm)}
                </Text>
              </>
            ) : (
              <Text className="font-mono text-xs text-carbon-950">Nenhum mercado no raio tem preço deste item.</Text>
            )}
            {trend !== undefined && (
              <View className="flex-row items-center gap-1.5 mt-3 pt-2.5 border-t border-carbon-950/25">
                {trend <= 0 ? <TrendingDown size={14} color={PALETTE.carbon[950]} /> : <TrendingUp size={14} color={PALETTE.carbon[950]} />}
                <Text className="font-mono-bold text-[11px] text-carbon-950">
                  {trend <= 0 ? 'BAIXOU' : 'SUBIU'} {Math.abs(trend).toFixed(1).replace('.', ',')}% NA ÚLTIMA SEMANA (MEDIANA)
                </Text>
              </View>
            )}
          </CyberPanel>

          {/* Gráfico */}
          <CyberPanel variant="carbon" tag={`Últimos ${HISTORY_DAYS} dias • R$${unit}`} code="CHART" className="mb-4">
            <PriceChart points={points} unitLabel={unit} />
            <Text className="font-sans text-[11px] text-sage-500 mt-2">
              Todas as marcas e embalagens, em todos os mercados. Preços em quarentena não entram.
            </Text>
          </CyberPanel>

          {/* Por mercado */}
          <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-2">Preço atual por mercado</Text>
          <View className="bg-carbon-850 border border-carbon-700 rounded-xs mb-5">
            {quotes.map((q, i) => {
              const outside = q.distanceKm > settings.searchRadiusKm;
              return (
                <View key={q.store.id} className={`px-3 py-2.5 flex-row items-center ${i < quotes.length - 1 ? 'border-b border-carbon-700/70' : ''} ${outside ? 'opacity-50' : ''}`}>
                  <View className="flex-1 pr-2">
                    <Text className="font-sans-semibold text-xs text-sage-100" numberOfLines={1}>
                      {q.store.name}
                    </Text>
                    <View className="flex-row items-center gap-1">
                      <Text className="font-mono text-[10px] text-sage-400" numberOfLines={1}>
                        {formatKm(q.distanceKm)}{outside ? ' • fora do raio' : ''} • {q.product.name}
                      </Text>
                      {q.quote.stale && (
                        <>
                          <Clock size={9} color={PALETTE.telemetry.warn} />
                          <Text className="font-mono text-[10px] text-telemetry-warn">{q.quote.ageDays}d</Text>
                        </>
                      )}
                    </View>
                  </View>
                  <Text className={`font-mono-bold text-[11px] ${i === 0 ? 'text-signal-500' : 'text-sage-200'}`}>
                    {formatBRL(q.unitPrice)}
                    {unit}
                  </Text>
                </View>
              );
            })}
            {quotes.length === 0 && <Text className="font-mono text-[11px] text-sage-500 p-3">Sem preços registrados.</Text>}
          </View>

          {/* Adicionar a uma lista */}
          {lists.length > 0 && (
            <View>
              <View className="flex-row items-center gap-1.5 mb-2">
                <ListPlus size={13} color={PALETTE.sage[300]} />
                <Text className="font-mono text-[10px] uppercase tracking-[1.2px] text-sage-300">Adicionar a uma lista</Text>
              </View>
              <View className="flex-row flex-wrap gap-2">
                {lists.map((l) => (
                  <Pressable
                    key={l.id}
                    onPress={() => addTo(l.id, l.name)}
                    className="px-2.5 py-1.5 bg-carbon-850 border border-carbon-600 rounded-xs active:border-signal-500"
                  >
                    <Text className="font-mono-medium text-[11px] text-sage-200">+ {l.name}</Text>
                  </Pressable>
                ))}
              </View>
              {notice && (
                <Text className={`font-mono text-[11px] mt-2 ${notice.error ? 'text-telemetry-alert' : 'text-telemetry-ok'}`}>
                  {notice.error ? '! ' : '[OK] '}
                  {notice.text}
                </Text>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
