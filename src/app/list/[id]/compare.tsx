import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, ChevronDown, ChevronUp, Clock, Info, MapPin, ShoppingCart, SlidersHorizontal, Split, Trophy } from 'lucide-react-native';
import { CyberPanel, SectionHeader } from '@/components/ui';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { useAppSession } from '@/context/AppSessionContext';
import { useShopping } from '@/context/ShoppingContext';
import { useTrip } from '@/context/TripContext';
import { TripRuleError, startTrip } from '@/domain/trip';
import { useBasketComparison } from '@/hooks/useBasketComparison';
import { MIN_COVERAGE, SPLIT_MIN_PCT, SPLIT_MIN_SAVINGS, TRAVEL_COST_PER_KM, type StoreBasket } from '@/domain/compare';
import { formatKm, storeAt } from '@/domain/geo';
import { useOrigin } from '@/context/LocationContext';
import { OriginBadge } from '@/components/OriginBadge';
import { itemLabel } from '@/domain/lists';
import { todayHoursLabel } from '@/domain/stores';
import { formatBRL } from '@/domain/units';
import { PALETTE, PELOTAS_SECTORS } from '@/theme/tokens';

const PRIORITY_LABEL = {
  'total-price': 'Menor total',
  balanced: 'Preço × distância',
  closest: 'Mais próximo',
} as const;

export default function CompareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, settings } = useAppSession();
  const { getList, priceIndex } = useShopping();
  const trip = useTrip();
  const list = getList(id);
  const result = useBasketComparison(list);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [tripError, setTripError] = useState<string | null>(null);

  /** Abre o Modo Mercado neste mercado (ou volta à compra já aberta nele). */
  function startAt(basket: StoreBasket) {
    if (!list) return;
    if (trip.active?.listId === list.id && trip.active.storeId === basket.store.id) {
      router.push('/trip');
      return;
    }
    try {
      const res = trip.begin(startTrip(list, basket, priceIndex));
      if (!res.ok) return setTripError(res.error);
      setTripError(null);
      router.push('/trip');
    } catch (err) {
      if (err instanceof TripRuleError) return setTripError(err.message);
      throw err;
    }
  }

  const sector = PELOTAS_SECTORS.find((s) => s.id === user?.sector) ?? PELOTAS_SECTORS[0];
  const origin = useOrigin();

  if (!list || !result) {
    return (
      <SafeAreaView className="flex-1 bg-carbon-900 px-5 pt-4">
        <ScreenTopBar label="Listas" />
        <Text className="font-mono text-sm text-sage-300">Lista não encontrada.</Text>
      </SafeAreaView>
    );
  }

  const { best, ranked, insufficient, savings, unpricedItems, excludedCount, itemCount, split } = result;
  // Com GPS, o mercado em que você está agora (se estiver no ranking).
  const hereStore = origin.source === 'gps' ? storeAt(origin.position, ranked.map((b) => ({ ...b, position: b.store.position }))) : undefined;

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label={list.name} meta="CMP // MALHA" fallback={`/list/${list.id}`} />

          <SectionHeader
            overline="Motor de Comparação"
            rightMeta={`${sector.code} // ${sector.label.toUpperCase()}`}
            title="Comparar mercados"
            subtitle={`${itemCount} itens pendentes`}
          />

          <OriginBadge className="mb-2" />

          {/* Parâmetros ativos */}
          <Pressable onPress={() => router.push('/(tabs)/settings')} className="mb-5">
            <View className="flex-row flex-wrap gap-2 items-center">
              {[
                `RAIO ${settings.searchRadiusKm} KM`,
                PRIORITY_LABEL[settings.sortPriority].toUpperCase(),
                `VALIDADE ${settings.maxPriceAgeDays}D`,
                settings.onlyOpenStores ? 'SÓ ABERTOS' : 'ABERTOS E FECHADOS',
              ].map((chip) => (
                <View key={chip} className="px-2 py-1 bg-carbon-950 border border-carbon-700 rounded-[2px]">
                  <Text className="font-mono-bold text-[9px] tracking-[1px] text-sage-300">{chip}</Text>
                </View>
              ))}
              <View className="flex-row items-center gap-1">
                <SlidersHorizontal size={12} color={PALETTE.signal[500]} />
                <Text className="font-mono-bold text-[9px] tracking-[1px] text-signal-500">AJUSTAR</Text>
              </View>
            </View>
          </Pressable>

          {hereStore && hereStore.store.id !== best?.store.id && (
            <Pressable
              onPress={() => startAt(hereStore)}
              accessibilityRole="button"
              className="flex-row items-center gap-2.5 bg-carbon-850 border border-telemetry-ok/60 rounded-xs px-3.5 py-2.5 mb-4 active:bg-carbon-800"
            >
              <MapPin size={15} color={PALETTE.telemetry.ok} />
              <Text className="font-sans text-xs text-sage-200 flex-1">
                Você está no <Text className="font-sans-semibold">{hereStore.store.name}</Text> (
                {formatBRL(hereStore.comparableTotal)}). Toque para fazer a compra aqui.
              </Text>
            </Pressable>
          )}

          {itemCount === 0 ? (
            <Empty text="Todos os itens estão marcados como comprados. Desmarque algum para comparar." />
          ) : !best ? (
            <Empty
              text={`Nenhum mercado no raio de ${settings.searchRadiusKm} km tem pelo menos ${Math.round(MIN_COVERAGE * 100)}% da lista${settings.onlyOpenStores ? ' aberto agora' : ''}. Aumente o raio nas configurações.`}
            />
          ) : (
            <View className="mb-5">
              <CyberPanel variant="orange" showStripes code="RANK.01" tag="Vencedor">
                <View className="flex-row items-center gap-2 mb-1">
                  <Trophy size={16} color={PALETTE.carbon[950]} />
                  <Text className="font-display text-lg text-carbon-950 flex-1" numberOfLines={1}>
                    {best.store.name}
                  </Text>
                </View>
                <Text className="font-display text-4xl text-carbon-950 tracking-tighter">
                  {formatBRL(best.comparableTotal)}
                </Text>
                <Text className="font-mono text-[10px] text-carbon-950/80 mt-1">
                  {formatKm(best.distanceKm)} • {Math.round(best.coverage * 100)}% da lista •{' '}
                  {best.open ? 'ABERTO' : 'FECHADO'} ({todayHoursLabel(best.store)})
                </Text>
                {savings > 0 && (
                  <View className="mt-3 pt-2.5 border-t border-carbon-950/25">
                    <Text className="font-mono-bold text-[11px] text-carbon-950">
                      ECONOMIA DE ATÉ {formatBRL(savings)} vs. o mais caro do raio
                    </Text>
                  </View>
                )}
                <Pressable
                  onPress={() => startAt(best)}
                  accessibilityRole="button"
                  className="mt-3 flex-row items-center justify-center gap-2 bg-carbon-950 rounded-xs py-2.5 active:opacity-80"
                >
                  <ShoppingCart size={14} color={PALETTE.signal[600]} />
                  <Text className="font-mono-bold text-[11px] uppercase tracking-[1.2px] text-signal-600">Fazer a compra aqui</Text>
                </Pressable>
              </CyberPanel>
              {tripError && (
                <Text className="font-mono text-[11px] text-telemetry-alert mt-2" accessibilityRole="alert">
                  ! {tripError}
                </Text>
              )}
            </View>
          )}

          {split && (
            <CyberPanel variant="sage" showStripes code="SPLIT" tag="Dividir em 2 mercados" className="mb-5">
              <View className="flex-row items-center gap-2 mb-1">
                <Split size={15} color={PALETTE.carbon[950]} />
                <Text className="font-display text-base text-carbon-950 flex-1">
                  Economize mais {formatBRL(split.savings)}
                </Text>
              </View>
              <Text className="font-mono text-[10px] text-carbon-950/80 mb-3">
                {formatBRL(split.total)} com deslocamento ({formatBRL(split.travelCost)}) vs. {formatBRL(split.singleTotal)} num mercado só
              </Text>
              {[
                { store: split.a, lines: split.linesA },
                { store: split.b, lines: split.linesB },
              ].map(({ store, lines }) => (
                <View key={store.id} className="mb-2.5">
                  <Text className="font-mono-bold text-[11px] text-carbon-950 uppercase">
                    {store.name} • {formatBRL(lines.reduce((s2, l) => s2 + l.cost, 0))}
                  </Text>
                  <Text className="font-sans text-xs text-carbon-950/85 leading-relaxed">
                    {lines.map((l) => itemLabel(l.item)).join(', ')}
                  </Text>
                </View>
              ))}
              <Text className="font-mono text-[10px] text-carbon-950/70">
                Rota casa → {split.a.name} → {split.b.name} → casa.
              </Text>
            </CyberPanel>
          )}

          {unpricedItems.length > 0 && (
            <View className="bg-signal-950 border border-telemetry-warn/50 rounded-xs px-3.5 py-2.5 mb-5 flex-row gap-2">
              <AlertTriangle size={14} color={PALETTE.telemetry.warn} />
              <Text className="font-mono text-[11px] text-telemetry-warn flex-1">
                Sem preço em nenhum mercado do raio: {unpricedItems.map(itemLabel).join(', ')}. Fora do total.
              </Text>
            </View>
          )}

          {ranked.length > 0 && (
            <>
              <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-3">
                Ranking • {ranked.length} mercados
              </Text>
              <View className="gap-2.5 mb-6">
                {ranked.map((basket, idx) => (
                  <StoreCard
                    key={basket.store.id}
                    rank={idx + 1}
                    basket={basket}
                    best={best}
                    showTravel={settings.sortPriority === 'balanced'}
                    expanded={expanded === basket.store.id}
                    onToggle={() => setExpanded((cur) => (cur === basket.store.id ? null : basket.store.id))}
                    onStart={() => startAt(basket)}
                  />
                ))}
              </View>
            </>
          )}

          {insufficient.length > 0 && (
            <View className="mb-6">
              <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-500 mb-2">
                Cobertura insuficiente (&lt; {Math.round(MIN_COVERAGE * 100)}%)
              </Text>
              {insufficient.map((b) => (
                <Text key={b.store.id} className="font-mono text-[11px] text-sage-500 py-1">
                  {b.store.name} • {Math.round(b.coverage * 100)}% • {formatKm(b.distanceKm)}
                </Text>
              ))}
            </View>
          )}

          {excludedCount > 0 && (
            <Text className="font-mono text-[10px] text-sage-500 mb-5">
              {excludedCount} mercado(s) fora do raio{settings.onlyOpenStores ? ' ou fechados agora' : ''} não entraram.
            </Text>
          )}

          <CyberPanel variant="recessed" tag="Como calculamos" code="RULES">
            <View className="gap-2">
              {[
                'Itens genéricos entram com a opção mais barata de cada mercado para a quantidade pedida (embalagens arredondadas para cima).',
                'Item faltante num mercado é estimado pela mediana da cidade, para comparar totais de forma justa.',
                `Mercados com menos de ${Math.round(MIN_COVERAGE * 100)}% da lista ficam fora do ranking.`,
                `Preço × distância soma R$ ${TRAVEL_COST_PER_KM.toFixed(2).replace('.', ',')}/km de ida e volta ao total.`,
                `Preços com mais de ${settings.maxPriceAgeDays} dias continuam valendo, mas aparecem como desatualizados.`,
                'Preços muito fora da mediana (erro de leitura) ficam em quarentena e não contam.',
                `Dividir em 2 mercados só aparece se economizar pelo menos ${formatBRL(SPLIT_MIN_SAVINGS)} e ${SPLIT_MIN_PCT}%, já com o deslocamento extra.`,
                'Base de demonstração: mercados e preços fictícios até a leitura de NFC-e (MOD.03).',
              ].map((rule) => (
                <View key={rule} className="flex-row gap-2">
                  <Info size={12} color={PALETTE.sage[400]} style={{ marginTop: 2 }} />
                  <Text className="font-sans text-xs text-sage-400 flex-1 leading-relaxed">{rule}</Text>
                </View>
              ))}
            </View>
          </CyberPanel>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <View className="bg-carbon-950 border border-dashed border-carbon-600 rounded-xs p-5 mb-5">
      <Text className="font-mono text-xs text-sage-400 text-center leading-relaxed">{text}</Text>
    </View>
  );
}

function StoreCard({
  rank,
  basket,
  best,
  showTravel,
  expanded,
  onToggle,
  onStart,
}: {
  rank: number;
  basket: StoreBasket;
  best?: StoreBasket;
  showTravel: boolean;
  expanded: boolean;
  onToggle: () => void;
  onStart: () => void;
}) {
  // Diferença para o vencedor na métrica do ranking (com deslocamento no modo equilíbrio).
  const diff = best
    ? showTravel
      ? basket.balancedScore - best.balancedScore
      : basket.comparableTotal - best.comparableTotal
    : 0;
  const diffLabel =
    rank === 1 ? 'MELHOR' : diff > 0 ? `+${formatBRL(diff)}` : diff < 0 ? `−${formatBRL(-diff)}` : 'EMPATE';
  const estimated = basket.missing.length > 0;
  const winner = rank === 1;

  return (
    <View className={`rounded-xs border overflow-hidden ${winner ? 'bg-signal-950 border-signal-500/60' : 'bg-carbon-850 border-carbon-700'}`}>
      <Pressable onPress={onToggle} className="p-3.5 active:bg-carbon-800">
        <View className="flex-row items-start">
          <Text className={`font-display text-2xl w-9 ${winner ? 'text-signal-500' : 'text-sage-400'}`}>
            {String(rank).padStart(2, '0')}
          </Text>
          <View className="flex-1 pr-2">
            <Text className="font-sans-semibold text-sm text-sage-100" numberOfLines={1}>
              {basket.store.name}
            </Text>
            <View className="flex-row items-center gap-1 mt-0.5">
              <MapPin size={10} color={PALETTE.sage[400]} />
              <Text className="font-mono text-[10px] text-sage-400" numberOfLines={1}>
                {formatKm(basket.distanceKm)} • {basket.open ? 'aberto' : 'fechado'} • {todayHoursLabel(basket.store)}
              </Text>
            </View>
          </View>
          <View className="items-end">
            <Text className="font-display text-lg text-sage-100">{formatBRL(basket.comparableTotal)}</Text>
            <Text className={`font-mono-bold text-[10px] ${rank > 1 && diff > 0 ? 'text-telemetry-alert' : 'text-telemetry-ok'}`}>
              {diffLabel}
            </Text>
          </View>
        </View>

        {/* Cobertura */}
        <View className="flex-row items-center gap-2 mt-2.5">
          <View className="flex-1 h-1.5 bg-carbon-950 rounded-full overflow-hidden border border-carbon-700">
            <View className="h-full bg-sage-300" style={{ width: `${Math.round(basket.coverage * 100)}%` }} />
          </View>
          <Text className="font-mono text-[10px] text-sage-400">{Math.round(basket.coverage * 100)}% da lista</Text>
          {expanded ? <ChevronUp size={14} color={PALETTE.sage[400]} /> : <ChevronDown size={14} color={PALETTE.sage[400]} />}
        </View>

        <View className="flex-row flex-wrap gap-x-3 gap-y-1 mt-1.5">
          {estimated && (
            <Text className="font-mono text-[10px] text-telemetry-warn">
              {basket.missing.length} faltante(s) estimado(s)
            </Text>
          )}
          {basket.staleCount > 0 && (
            <Text className="font-mono text-[10px] text-telemetry-warn">{basket.staleCount} preço(s) desatualizado(s)</Text>
          )}
          {showTravel && (
            <Text className="font-mono text-[10px] text-sage-400">
              + {formatBRL(basket.travelCost)} deslocamento = {formatBRL(basket.balancedScore)}
            </Text>
          )}
        </View>
      </Pressable>

      {expanded && (
        <View className="border-t border-carbon-700 px-3.5 py-2.5 bg-carbon-950">
          {basket.lines.map((line) => (
            <View key={line.item.id} className="flex-row items-start py-1.5 border-b border-carbon-800">
              <View className="flex-1 pr-2">
                <Text className="font-sans text-xs text-sage-100" numberOfLines={1}>
                  {line.product.name}
                </Text>
                <View className="flex-row items-center gap-1">
                  <Text className="font-mono text-[10px] text-sage-500">
                    {line.packs} × {formatBRL(line.quote.price)}
                  </Text>
                  {line.quote.stale && (
                    <View className="flex-row items-center gap-0.5">
                      <Clock size={9} color={PALETTE.telemetry.warn} />
                      <Text className="font-mono text-[10px] text-telemetry-warn">{line.quote.ageDays}d</Text>
                    </View>
                  )}
                </View>
              </View>
              <Text className="font-mono-bold text-[11px] text-sage-200">{formatBRL(line.cost)}</Text>
            </View>
          ))}
          {basket.missing.map((m) => (
            <View key={m.item.id} className="flex-row items-start py-1.5 border-b border-carbon-800">
              <View className="flex-1 pr-2">
                <Text className="font-sans text-xs text-sage-500" numberOfLines={1}>
                  {itemLabel(m.item)}
                </Text>
                <Text className="font-mono text-[10px] text-telemetry-warn">não encontrado • estimativa da cidade</Text>
              </View>
              <Text className="font-mono text-[11px] text-sage-500">
                {m.estimate !== undefined ? `~${formatBRL(m.estimate)}` : '—'}
              </Text>
            </View>
          ))}
          <Text className="font-mono text-[10px] text-sage-500 mt-2">
            {basket.store.address} • CNPJ {basket.store.cnpj}
          </Text>
          <Pressable
            onPress={onStart}
            accessibilityRole="button"
            className="mt-2.5 flex-row items-center justify-center gap-2 border border-signal-500 rounded-xs py-2 active:bg-signal-950"
          >
            <ShoppingCart size={13} color={PALETTE.signal[500]} />
            <Text className="font-mono-bold text-[10px] uppercase tracking-[1.2px] text-signal-500">Comprar neste mercado</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
