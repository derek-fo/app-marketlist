import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronRight, Copy, ListPlus, Plus, ShoppingCart, Trash2 } from 'lucide-react-native';
import { CyberButton, CyberInput, CyberPanel, SectionHeader } from '@/components/ui';
import { useShopping } from '@/context/ShoppingContext';
import { useTrip } from '@/context/TripContext';
import { ActiveTripBanner } from '@/components/ActiveTripBanner';
import { tripTotals } from '@/domain/trip';
import { useCompareOptions } from '@/hooks/useBasketComparison';
import { compareBasket } from '@/domain/compare';
import { MAX_LISTS, pendingItems, type ShoppingList } from '@/domain/lists';
import { allStores } from '@/domain/stores';
import { formatBRL } from '@/domain/units';
import { PALETTE } from '@/theme/tokens';

function relativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.floor(h / 24)} d`;
}

export default function ListsScreen() {
  const router = useRouter();
  const { lists, createList, duplicateList, deleteList, priceIndex } = useShopping();
  const options = useCompareOptions();
  const { history } = useTrip();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  // Prévia do melhor mercado em cada lista
  const previews = useMemo(() => {
    const map = new Map<string, { store: string; total: number } | null>();
    for (const list of lists) {
      const res = compareBasket(list, allStores(), priceIndex, options);
      map.set(list.id, res.best ? { store: res.best.store.name, total: res.best.comparableTotal } : null);
    }
    return map;
  }, [lists, priceIndex, options]);

  function openList(list: ShoppingList) {
    router.push({ pathname: '/list/[id]', params: { id: list.id } });
  }

  function handleCreate() {
    setError(null);
    const res = createList(name);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setName('');
    openList(res.value);
  }

  function handleDuplicate(id: string) {
    const res = duplicateList(id);
    if (!res.ok) setError(res.error);
  }

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-[520px] self-center">
          <SectionHeader
            overline="Módulo 02 // Cestas"
            rightMeta={`${lists.length}/${MAX_LISTS} LISTAS`}
            title="Listas"
            subtitle="Monte a cesta e compare o total nos mercados do raio"
            showLogo
          />

          <ActiveTripBanner className="mb-4" />

          <CyberPanel variant="carbon" tag="Nova Lista" code="LST.NEW" showStripes className="mb-6">
            <CyberInput
              label="Nome da lista"
              fieldCode="ID // 01"
              placeholder="Ex.: Rancho do mês"
              value={name}
              onChangeText={(t) => {
                setName(t);
                setError(null);
              }}
              onSubmitEditing={handleCreate}
              returnKeyType="done"
              maxLength={40}
              error={error ?? undefined}
              icon={<ListPlus size={16} color={PALETTE.sage[400]} />}
            />
            <CyberButton
              label="Criar lista"
              sublabel="Adicione itens genéricos ou de marca"
              rightCode="+ LST"
              icon={<Plus size={16} color={PALETTE.carbon[950]} />}
              onPress={handleCreate}
            />
          </CyberPanel>

          <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-3">
            Suas Listas
          </Text>

          {lists.length === 0 ? (
            <View className="bg-carbon-950 border border-dashed border-carbon-600 rounded-xs p-5 items-center">
              <Text className="font-mono text-xs text-sage-400 text-center">
                Nenhuma lista ainda. Crie a primeira acima — sugerimos os itens básicos da cesta.
              </Text>
            </View>
          ) : (
            <View className="gap-2.5">
              {lists.map((list) => {
                const pending = pendingItems(list).length;
                const preview = previews.get(list.id);
                const confirming = confirmDelete === list.id;
                return (
                  <View key={list.id} className="bg-carbon-850 border border-carbon-700 rounded-xs overflow-hidden">
                    <Pressable onPress={() => openList(list)} className="p-4 flex-row items-center active:bg-carbon-800">
                      <View className="flex-1 pr-3">
                        <Text className="font-display text-sm text-sage-100 uppercase tracking-[0.8px]" numberOfLines={1}>
                          {list.name}
                        </Text>
                        <Text className="font-mono text-[11px] text-sage-400 mt-0.5">
                          {list.items.length} itens • {pending} pendentes • {relativeDate(list.updatedAt)}
                        </Text>
                        {preview ? (
                          <Text className="font-mono text-[11px] text-signal-400 mt-1" numberOfLines={1}>
                            ▲ {formatBRL(preview.total)} em {preview.store}
                          </Text>
                        ) : pending > 0 ? (
                          <Text className="font-mono text-[11px] text-telemetry-warn mt-1">Sem mercado elegível no raio</Text>
                        ) : null}
                      </View>
                      <ChevronRight size={18} color={PALETTE.signal[500]} />
                    </Pressable>
                    <View className="flex-row border-t border-carbon-700">
                      <Pressable
                        onPress={() => handleDuplicate(list.id)}
                        className="flex-1 flex-row items-center justify-center gap-1.5 py-2.5 active:bg-carbon-800"
                      >
                        <Copy size={13} color={PALETTE.sage[300]} />
                        <Text className="font-mono-bold text-[10px] tracking-[1px] text-sage-300">DUPLICAR</Text>
                      </Pressable>
                      <View className="w-[1px] bg-carbon-700" />
                      <Pressable
                        onPress={() => {
                          if (confirming) {
                            deleteList(list.id);
                            setConfirmDelete(null);
                          } else {
                            setConfirmDelete(list.id);
                          }
                        }}
                        className={`flex-1 flex-row items-center justify-center gap-1.5 py-2.5 ${confirming ? 'bg-signal-950' : 'active:bg-carbon-800'}`}
                      >
                        <Trash2 size={13} color={PALETTE.telemetry.alert} />
                        <Text className="font-mono-bold text-[10px] tracking-[1px] text-telemetry-alert">
                          {confirming ? 'TOCAR P/ CONFIRMAR' : 'EXCLUIR'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {history.length > 0 && (
            <View className="mt-7">
              <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-3">
                Últimas compras
              </Text>
              <View className="bg-carbon-850 border border-carbon-700 rounded-xs">
                {history.slice(0, 5).map((t, i, arr) => (
                  <Pressable
                    key={t.id}
                    onPress={() => router.push({ pathname: '/trip/[id]', params: { id: t.id } })}
                    className={`px-3.5 py-2.5 flex-row items-center gap-2.5 active:bg-carbon-800 ${i < arr.length - 1 ? 'border-b border-carbon-700/70' : ''}`}
                  >
                    <ShoppingCart size={14} color={PALETTE.sage[400]} />
                    <View className="flex-1">
                      <Text className="font-sans-semibold text-xs text-sage-100" numberOfLines={1}>
                        {t.storeName}
                      </Text>
                      <Text className="font-mono text-[10px] text-sage-400" numberOfLines={1}>
                        {t.listName} • {relativeDate(t.finishedAt ?? t.startedAt)}
                      </Text>
                    </View>
                    <Text className="font-mono-bold text-[11px] text-sage-200">{formatBRL(tripTotals(t).spent)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
