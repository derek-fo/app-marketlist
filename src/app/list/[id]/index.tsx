import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BarChart3, Check, Eraser, Minus, Pencil, Plus, QrCode, Search, Sparkles, Tag, Trash2, X } from 'lucide-react-native';
import { CyberButton, CyberPanel, SectionHeader } from '@/components/ui';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { ActiveTripBanner } from '@/components/ActiveTripBanner';
import { useShopping } from '@/context/ShoppingContext';
import { useAppSession } from '@/context/AppSessionContext';
import { useNfce } from '@/context/NfceContext';
import { useBasketComparison } from '@/hooks/useBasketComparison';
import { CATEGORIES, CATEGORY_ORDER, getGeneric, productsOfGeneric, searchCatalog, type CatalogHit } from '@/domain/catalog';
import { itemCategory, itemGeneric, itemLabel, itemProduct, suggestItems, type ListItem } from '@/domain/lists';
import { formatBRL, formatQty, refUnitLabel, unitPrice } from '@/domain/units';
import { allStores } from '@/domain/stores';
import { PALETTE } from '@/theme/tokens';

export default function ListDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const shopping = useShopping();
  const list = shopping.getList(id);
  const comparison = useBasketComparison(list);
  const { settings } = useAppSession();
  const { receipts } = useNfce();
  // Momento em que a tela abriu (render precisa ser puro: nada de Date.now() no corpo).
  const [openedAt] = useState(() => Date.now());

  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');

  const hits = useMemo(() => searchCatalog(query), [query]);
  const suggestions = useMemo(
    () => (list ? suggestItems(list, shopping.lists) : []),
    [list, shopping.lists]
  );

  /** Menor R$/unidade da cidade para o genérico — referência ao buscar. */
  const cityUnitPrice = (genericKey: string, productId?: string): number | undefined => {
    const products = productId ? productsOfGeneric(genericKey).filter((p) => p.id === productId) : productsOfGeneric(genericKey);
    let best: number | undefined;
    for (const p of products) {
      for (const s of allStores()) {
        const q = shopping.priceIndex.quote(p.id, s.id);
        if (!q) continue;
        const up = unitPrice(p, q.price);
        if (best === undefined || up < best) best = up;
      }
    }
    return best;
  };

  if (!list) {
    return (
      <SafeAreaView className="flex-1 bg-carbon-900 px-5 pt-4">
        <ScreenTopBar label="Listas" />
        <Text className="font-mono text-sm text-sage-300">Lista não encontrada (talvez tenha sido excluída).</Text>
      </SafeAreaView>
    );
  }

  const listId = list.id;

  function add(hit: CatalogHit | { kind: 'generic'; key: string }) {
    const input =
      'key' in hit
        ? { kind: 'generic' as const, genericKey: hit.key }
        : hit.kind === 'generic'
          ? { kind: 'generic' as const, genericKey: hit.generic.key }
          : { kind: 'product' as const, productId: hit.product.id };
    const res = shopping.addItem(listId, input);
    const label = 'key' in hit ? getGeneric(hit.key)?.label : hit.kind === 'generic' ? hit.generic.label : hit.product.name;
    setNotice(res.ok ? { text: `+ ${label}` } : { text: res.error, error: true });
    setTimeout(() => setNotice(null), 2200);
  }

  function saveName() {
    const res = shopping.renameList(listId, draftName);
    if (!res.ok) {
      setNotice({ text: res.error, error: true });
      return;
    }
    setRenaming(false);
  }

  // Agrupa por categoria, pendentes antes dos comprados
  const grouped = CATEGORY_ORDER.map((cat) => ({
    cat,
    items: list.items
      .filter((i) => itemCategory(i) === cat)
      .sort((a, b) => Number(a.checked) - Number(b.checked)),
  })).filter((g) => g.items.length > 0);

  const checkedCount = list.items.filter((i) => i.checked).length;
  const best = comparison?.best;
  // Lembrete: marcou itens como comprados e não leu nenhuma nota nas últimas 12 h.
  const lastScan = receipts[0] ? new Date(receipts[0].scannedAt).getTime() : 0;
  const showReminder = settings.receiptReminder && checkedCount > 0 && openedAt - lastScan > 12 * 60 * 60 * 1000;

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label="Listas" meta={list.id.slice(0, 12)} />

          {renaming ? (
            <View className="flex-row items-center gap-2 mb-5">
              <TextInput
                value={draftName}
                onChangeText={setDraftName}
                autoFocus
                maxLength={40}
                onSubmitEditing={saveName}
                className="flex-1 bg-carbon-950 border border-signal-500 rounded-xs px-3 py-2.5 font-display text-lg text-sage-100"
                style={{ outlineStyle: 'none' } as never}
              />
              <Pressable onPress={saveName} className="w-10 h-10 bg-signal-500 rounded-xs items-center justify-center">
                <Check size={18} color={PALETTE.carbon[950]} />
              </Pressable>
              <Pressable onPress={() => setRenaming(false)} className="w-10 h-10 border border-carbon-600 rounded-xs items-center justify-center">
                <X size={18} color={PALETTE.sage[300]} />
              </Pressable>
            </View>
          ) : (
            <View>
              <SectionHeader
                overline="Cesta de Compras"
                rightMeta={`${list.items.length} ITENS`}
                title={list.name}
                subtitle={`${list.items.length - checkedCount} pendentes • ${checkedCount} comprados`}
              />
              <Pressable
                onPress={() => {
                  setDraftName(list.name);
                  setRenaming(true);
                }}
                className="absolute right-0 top-9 p-2"
                accessibilityLabel="Renomear lista"
              >
                <Pencil size={16} color={PALETTE.sage[400]} />
              </Pressable>
            </View>
          )}

          <ActiveTripBanner listId={listId} className="mb-4" />

          {showReminder && (
            <Pressable
              onPress={() => router.push('/nfce/scan')}
              className="flex-row items-center gap-2.5 bg-carbon-850 border border-signal-500/60 rounded-xs px-3.5 py-2.5 mb-4 active:bg-carbon-800"
            >
              <QrCode size={16} color={PALETTE.signal[500]} />
              <Text className="font-sans text-xs text-sage-200 flex-1">
                Já comprou? <Text className="font-sans-semibold">Leia a NFC-e</Text> para atualizar os preços do mercado.
              </Text>
            </Pressable>
          )}

          {/* Resumo da comparação */}
          {comparison && comparison.itemCount > 0 && (
            <Pressable
              onPress={() => router.push({ pathname: '/list/[id]/compare', params: { id: listId } })}
              className="mb-5"
            >
              <View className="bg-signal-500 border border-signal-400 rounded-xs px-4 py-3 flex-row items-center justify-between active:bg-signal-600">
                <View className="flex-1 pr-3">
                  <Text className="font-mono text-[10px] uppercase tracking-[1px] text-carbon-950/80">
                    {best ? 'Melhor cesta no raio' : 'Comparação'}
                  </Text>
                  <Text className="font-display text-xl text-carbon-950 tracking-tight" numberOfLines={1}>
                    {best ? `${formatBRL(best.comparableTotal)} • ${best.store.name}` : 'Nenhum mercado elegível'}
                  </Text>
                  {best && comparison.savings > 0 ? (
                    <Text className="font-mono-bold text-[10px] text-carbon-950/85 mt-0.5">
                      ECONOMIA DE ATÉ {formatBRL(comparison.savings)} • {comparison.ranked.length} MERCADOS
                    </Text>
                  ) : null}
                </View>
                <BarChart3 size={22} color={PALETTE.carbon[950]} />
              </View>
            </Pressable>
          )}

          {/* Busca no catálogo */}
          <CyberPanel variant="carbon" tag="Adicionar Item" code="CAT.SRCH" showStripes className="mb-5">
            <View className="flex-row items-center bg-carbon-950 border border-carbon-700 rounded-xs overflow-hidden mb-2">
              <View className="w-1 self-stretch bg-signal-500" />
              <View className="pl-3">
                <Search size={15} color={PALETTE.sage[400]} />
              </View>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar produto, marca ou código EAN"
                placeholderTextColor={PALETTE.sage[500]}
                autoCorrect={false}
                className="flex-1 px-3 py-3 font-sans text-sm text-sage-100"
                style={{ outlineStyle: 'none' } as never}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} className="px-3 py-3" accessibilityLabel="Limpar busca">
                  <X size={15} color={PALETTE.sage[400]} />
                </Pressable>
              ) : null}
            </View>

            {notice && (
              <Text className={`font-mono text-[11px] mb-2 ${notice.error ? 'text-telemetry-alert' : 'text-telemetry-ok'}`}>
                {notice.error ? '! ' : '[OK] '}
                {notice.text}
              </Text>
            )}

            {query ? (
              hits.length === 0 ? (
                <Text className="font-mono text-[11px] text-sage-500 py-2">
                  Nada encontrado. O catálogo cresce com as notas lidas (MOD.03).
                </Text>
              ) : (
                <View>
                  {hits.map((hit) => {
                    const isGeneric = hit.kind === 'generic';
                    const generic = hit.generic;
                    const up = cityUnitPrice(generic.key, isGeneric ? undefined : hit.product.id);
                    return (
                      <Pressable
                        key={isGeneric ? `g-${generic.key}` : `p-${hit.product.id}`}
                        onPress={() => add(hit)}
                        className="flex-row items-center py-2.5 border-b border-carbon-700/70 active:bg-carbon-800"
                      >
                        <View
                          className={`px-1.5 py-0.5 rounded-[2px] mr-2.5 ${isGeneric ? 'bg-sage-200' : 'bg-carbon-700'}`}
                        >
                          <Text className={`font-mono-bold text-[9px] ${isGeneric ? 'text-carbon-950' : 'text-sage-200'}`}>
                            {isGeneric ? 'GEN' : 'MARCA'}
                          </Text>
                        </View>
                        <View className="flex-1 pr-2">
                          <Text className="font-sans-semibold text-sm text-sage-100" numberOfLines={1}>
                            {isGeneric ? generic.label : hit.product.name}
                          </Text>
                          <Text className="font-mono text-[10px] text-sage-400">
                            {isGeneric ? 'Qualquer marca • ' : ''}
                            {CATEGORIES[generic.category].label}
                            {up !== undefined ? ` • desde ${formatBRL(up)}${refUnitLabel(generic.refUnit)}` : ''}
                          </Text>
                        </View>
                        <Plus size={18} color={PALETTE.signal[500]} />
                      </Pressable>
                    );
                  })}
                </View>
              )
            ) : suggestions.length > 0 ? (
              <View>
                <View className="flex-row items-center gap-1.5 mb-2 mt-1">
                  <Sparkles size={12} color={PALETTE.sage[300]} />
                  <Text className="font-mono text-[10px] uppercase tracking-[1.2px] text-sage-300">Sugestões rápidas</Text>
                </View>
                <View className="flex-row flex-wrap gap-2">
                  {suggestions.map((key) => (
                    <Pressable
                      key={key}
                      onPress={() => add({ kind: 'generic', key })}
                      className="flex-row items-center gap-1 px-2.5 py-1.5 bg-carbon-950 border border-carbon-700 rounded-xs active:border-signal-500"
                    >
                      <Plus size={11} color={PALETTE.signal[500]} />
                      <Text className="font-mono-medium text-[11px] text-sage-200">{getGeneric(key)?.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </CyberPanel>

          {/* Itens */}
          {grouped.length === 0 ? (
            <View className="bg-carbon-950 border border-dashed border-carbon-600 rounded-xs p-5 items-center mb-5">
              <Text className="font-mono text-xs text-sage-400 text-center">
                Lista vazia. Busque um item ou toque numa sugestão.
              </Text>
            </View>
          ) : (
            grouped.map(({ cat, items }) => (
              <View key={cat} className="mb-4">
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300">
                    {CATEGORIES[cat].label}
                  </Text>
                  <Text className="font-mono text-[10px] text-sage-500">{CATEGORIES[cat].code}</Text>
                </View>
                <View className="bg-carbon-850 border border-carbon-700 rounded-xs">
                  {items.map((item, idx) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      last={idx === items.length - 1}
                      onToggle={() => shopping.toggleItem(listId, item.id)}
                      onStep={(d) => shopping.stepQty(listId, item.id, d)}
                      onRemove={() => shopping.removeItem(listId, item.id)}
                      onOpen={() => {
                        const key = itemGeneric(item)?.key;
                        if (key) router.push({ pathname: '/item/[key]', params: { key } });
                      }}
                    />
                  ))}
                </View>
              </View>
            ))
          )}

          <View className="gap-2.5 mt-1">
            {comparison && comparison.itemCount > 0 && (
              <CyberButton
                label="Comparar mercados"
                sublabel="Total da cesta em cada mercado do raio"
                rightCode="CMP"
                icon={<BarChart3 size={16} color={PALETTE.carbon[950]} />}
                onPress={() => router.push({ pathname: '/list/[id]/compare', params: { id: listId } })}
              />
            )}
            {checkedCount > 0 && (
              <CyberButton
                variant="outline"
                label={`Limpar comprados (${checkedCount})`}
                sublabel="Remove da lista os itens já marcados"
                rightCode="CLR"
                icon={<Eraser size={16} color={PALETTE.sage[200]} />}
                onPress={() => shopping.clearChecked(listId)}
              />
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ItemRow({
  item,
  last,
  onToggle,
  onStep,
  onRemove,
  onOpen,
}: {
  item: ListItem;
  last: boolean;
  onToggle: () => void;
  onStep: (d: 1 | -1) => void;
  onRemove: () => void;
  onOpen: () => void;
}) {
  const generic = itemGeneric(item);
  const product = itemProduct(item);
  const qtyLabel =
    item.kind === 'product'
      ? `${item.quantity} ${item.quantity === 1 ? 'emb.' : 'embs.'}`
      : formatQty(item.quantity, generic?.refUnit ?? 'un');

  return (
    <View className={`flex-row items-center px-3 py-2.5 ${last ? '' : 'border-b border-carbon-700/70'}`}>
      <Pressable
        onPress={onToggle}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked }}
        aria-checked={item.checked}
        className={`w-5 h-5 rounded-xs border items-center justify-center mr-3 ${
          item.checked ? 'bg-telemetry-ok border-telemetry-ok' : 'border-carbon-600 bg-carbon-950'
        }`}
      >
        {item.checked && <Check size={13} color={PALETTE.carbon[950]} />}
      </Pressable>

      <Pressable onPress={onOpen} accessibilityHint="Ver histórico de preço" className={`flex-1 pr-2 ${item.checked ? 'opacity-45' : ''}`}>
        <Text
          className={`font-sans-semibold text-sm text-sage-100 ${item.checked ? 'line-through' : ''}`}
          numberOfLines={1}
        >
          {itemLabel(item)}
        </Text>
        <View className="flex-row items-center gap-1 mt-0.5">
          {product ? <Tag size={10} color={PALETTE.sage[400]} /> : null}
          <Text className="font-mono text-[10px] text-sage-400">
            {product ? `Marca fixa • ${product.brand ?? 'granel'}` : 'Genérico • menor preço do mercado'}
          </Text>
        </View>
      </Pressable>

      <View className="flex-row items-center bg-carbon-950 border border-carbon-700 rounded-xs">
        <Pressable onPress={() => onStep(-1)} className="px-2 py-1.5" hitSlop={4} accessibilityLabel="Diminuir">
          <Minus size={13} color={PALETTE.sage[300]} />
        </Pressable>
        <Text className="font-mono-bold text-[11px] text-sage-100 min-w-[54px] text-center">{qtyLabel}</Text>
        <Pressable onPress={() => onStep(1)} className="px-2 py-1.5" hitSlop={4} accessibilityLabel="Aumentar">
          <Plus size={13} color={PALETTE.signal[500]} />
        </Pressable>
      </View>

      <Pressable onPress={onRemove} className="pl-2.5 py-1.5" hitSlop={6} accessibilityLabel="Remover item">
        <Trash2 size={14} color={PALETTE.sage[500]} />
      </Pressable>
    </View>
  );
}
