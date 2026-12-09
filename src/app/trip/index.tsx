import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AlertTriangle, Check, PackageX, PencilLine, RotateCcw, ShoppingCart, Wallet } from 'lucide-react-native';
import { CyberButton, CyberPanel, SectionHeader } from '@/components/ui';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { useShopping } from '@/context/ShoppingContext';
import { useTrip } from '@/context/TripContext';
import { parseBRNumber } from '@/domain/nfce/parse';
import { BUDGET_WARN_PCT, TRIP_STALE_HOURS, isSuspiciousPrice, isTripStale, tripTotals, type TripLine } from '@/domain/trip';
import { formatBRL } from '@/domain/units';
import { PALETTE } from '@/theme/tokens';

const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function ActiveTripScreen() {
  const router = useRouter();
  const trip = useTrip();
  const { priceIndex, checkItems } = useShopping();
  const [openedAt] = useState(() => Date.now());
  const [editing, setEditing] = useState<string | null>(null);
  const [priceText, setPriceText] = useState('');
  const [budgetText, setBudgetText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const active = trip.active;

  if (!active) {
    return (
      <SafeAreaView className="flex-1 bg-carbon-900 px-5 pt-4">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label="Listas" />
          <View className="bg-carbon-950 border border-dashed border-carbon-600 rounded-xs p-5">
            <Text className="font-mono text-xs text-sage-400 text-center leading-relaxed">
              Nenhuma compra em andamento. Abra uma lista, compare os mercados e toque em &quot;Fazer a compra aqui&quot;.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const totals = tripTotals(active);
  const stale = isTripStale(active, new Date(openedAt));
  const pending = active.lines.filter((l) => l.status === 'pending');
  const taken = active.lines.filter((l) => l.status === 'taken');
  const missing = active.lines.filter((l) => l.status === 'missing');

  function report(res: { ok: true } | { ok: false; error: string }) {
    setError(res.ok ? null : res.error);
    return res.ok;
  }

  function openEditor(line: TripLine) {
    setEditing(line.id);
    setPriceText(line.expectedPrice !== undefined ? line.expectedPrice.toFixed(2).replace('.', ',') : '');
    setError(null);
  }

  function confirmPrice(lineId: string) {
    if (report(trip.take(lineId, parseBRNumber(priceText)))) setEditing(null);
  }

  function saveBudget() {
    const raw = (budgetText ?? '').trim();
    if (report(trip.budget(raw ? parseBRNumber(raw) : undefined))) setBudgetText(null);
  }

  function finish() {
    const res = trip.finish(priceIndex);
    if (!res.ok) return setError(res.error);
    checkItems(res.value.trip.listId, res.value.checkedItemIds);
    router.replace({ pathname: '/trip/[id]', params: { id: res.value.trip.id } });
  }

  function cancel() {
    if (!confirmCancel) {
      setConfirmCancel(true);
      setTimeout(() => setConfirmCancel(false), 3000);
      return;
    }
    const listId = active!.listId;
    trip.cancel();
    router.replace({ pathname: '/list/[id]', params: { id: listId } });
  }

  const budget = active.budget;
  const budgetPct = budget ? Math.min(1, totals.spent / budget) : 0;
  const projectedPct = budget ? Math.min(1, totals.projected / budget) : 0;
  const budgetColor =
    totals.budgetStatus === 'over' ? 'text-telemetry-alert' : totals.budgetStatus === 'warn' ? 'text-telemetry-warn' : 'text-telemetry-ok';

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label={active.listName} meta="MOD.05 // MERCADO" fallback={`/list/${active.listId}`} />
          <SectionHeader
            overline="Compra em andamento"
            rightMeta={`INÍCIO ${hhmm(active.startedAt)}`}
            title={active.storeName}
            subtitle={`${totals.taken} no carrinho • ${totals.pending} pendente(s) • ${totals.missing} em falta`}
          />

          {stale && (
            <View className="bg-signal-950 border border-telemetry-warn/50 rounded-xs px-3.5 py-2.5 mb-4 flex-row gap-2">
              <AlertTriangle size={14} color={PALETTE.telemetry.warn} />
              <Text className="font-mono text-[11px] text-telemetry-warn flex-1">
                Esta compra está aberta há mais de {TRIP_STALE_HOURS} h. Finalize o que foi pego ou cancele.
              </Text>
            </View>
          )}

          {/* Total e orçamento */}
          <CyberPanel variant="orange" showStripes code="CART" tag="No carrinho" className="mb-4">
            <Text className="font-display text-4xl text-carbon-950 tracking-tighter">{formatBRL(totals.spent)}</Text>
            <Text className="font-mono text-[10px] text-carbon-950/85 mt-1">
              Projeção com pendentes: {formatBRL(totals.projected)}
              {totals.taken > 0 && totals.spent !== totals.expectedForTaken
                ? ` • ${totals.spent < totals.expectedForTaken ? 'pagando ' + formatBRL(totals.expectedForTaken - totals.spent) + ' a menos' : 'pagando ' + formatBRL(totals.spent - totals.expectedForTaken) + ' a mais'} que o esperado`
                : ''}
            </Text>
          </CyberPanel>

          <View className="bg-carbon-850 border border-carbon-700 rounded-xs p-3.5 mb-5">
            <View className="flex-row items-center gap-2 mb-2">
              <Wallet size={14} color={PALETTE.sage[300]} />
              <Text className="font-mono-bold text-[11px] uppercase tracking-[1.4px] text-sage-300 flex-1">Orçamento</Text>
              {budgetText === null && (
                <Pressable onPress={() => setBudgetText(budget ? budget.toFixed(2).replace('.', ',') : '')} hitSlop={8}>
                  <Text className="font-mono-bold text-[10px] tracking-[1px] text-signal-500">{budget ? 'ALTERAR' : 'DEFINIR'}</Text>
                </Pressable>
              )}
            </View>
            {budgetText !== null ? (
              <View className="flex-row items-center gap-2">
                <Text className="font-mono text-sm text-sage-300">R$</Text>
                <TextInput
                  value={budgetText}
                  onChangeText={setBudgetText}
                  keyboardType="decimal-pad"
                  placeholder="vazio = sem orçamento"
                  placeholderTextColor={PALETTE.sage[500]}
                  autoFocus
                  onSubmitEditing={saveBudget}
                  className="flex-1 bg-carbon-950 border border-carbon-600 rounded-xs px-2.5 py-2 font-mono text-sm text-sage-100"
                  style={{ outlineStyle: 'none' } as never}
                  accessibilityLabel="Valor do orçamento"
                />
                <Pressable onPress={saveBudget} className="px-3 py-2 bg-signal-500 rounded-xs" accessibilityRole="button">
                  <Text className="font-mono-bold text-[11px] text-carbon-950">OK</Text>
                </Pressable>
              </View>
            ) : budget ? (
              <>
                <View className="h-2 bg-carbon-950 rounded-full overflow-hidden border border-carbon-700 mb-1.5">
                  <View className="absolute h-full bg-carbon-600" style={{ width: `${Math.round(projectedPct * 100)}%` }} />
                  <View
                    className={`h-full ${totals.budgetStatus === 'over' ? 'bg-telemetry-alert' : totals.budgetStatus === 'warn' ? 'bg-telemetry-warn' : 'bg-telemetry-ok'}`}
                    style={{ width: `${Math.round(budgetPct * 100)}%` }}
                  />
                </View>
                <Text className={`font-mono-bold text-[11px] ${budgetColor}`}>
                  {totals.budgetStatus === 'over'
                    ? `ESTOUROU EM ${formatBRL(totals.spent - budget)}`
                    : totals.projected > budget
                      ? `PROJEÇÃO PASSA EM ${formatBRL(totals.projected - budget)}`
                      : totals.budgetStatus === 'warn'
                        ? `${Math.round(BUDGET_WARN_PCT * 100)}% DO ORÇAMENTO USADO`
                        : `SOBRAM ${formatBRL(budget - totals.spent)}`}
                  <Text className="font-mono text-[11px] text-sage-400"> • de {formatBRL(budget)}</Text>
                </Text>
              </>
            ) : (
              <Text className="font-sans text-xs text-sage-400">Sem orçamento. Defina um valor para receber aviso antes de estourar.</Text>
            )}
          </View>

          {error && (
            <Text className="font-mono text-[11px] text-telemetry-alert mb-3" accessibilityRole="alert">
              ! {error}
            </Text>
          )}

          {/* Pendentes */}
          <SectionTitle text={`Pegar • ${pending.length}`} />
          <View className="gap-2 mb-5">
            {pending.length === 0 && <Text className="font-mono text-[11px] text-sage-500">Tudo resolvido. Pode finalizar.</Text>}
            {pending.map((line) => (
              <View key={line.id} className="bg-carbon-850 border border-carbon-700 rounded-xs p-3">
                <View className="flex-row items-start">
                  <View className="flex-1 pr-2">
                    <Text className="font-sans-semibold text-sm text-sage-100" numberOfLines={1}>
                      {line.label}
                    </Text>
                    <Text className="font-mono text-[10px] text-sage-400" numberOfLines={1}>
                      {line.packs} × {line.productName}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="font-mono-bold text-xs text-sage-200">
                      {line.expectedPrice !== undefined ? formatBRL(line.expectedPrice) : '—'}
                    </Text>
                    <Text className={`font-mono text-[9px] ${line.estimated ? 'text-telemetry-warn' : 'text-sage-500'}`}>
                      {line.estimated ? 'ESTIMATIVA CIDADE' : 'PREÇO DO MERCADO'}
                    </Text>
                  </View>
                </View>

                {editing === line.id ? (
                  <View className="flex-row items-center gap-2 mt-2.5">
                    <Text className="font-mono text-xs text-sage-300">R$/emb.</Text>
                    <TextInput
                      value={priceText}
                      onChangeText={setPriceText}
                      keyboardType="decimal-pad"
                      autoFocus
                      selectTextOnFocus
                      onSubmitEditing={() => confirmPrice(line.id)}
                      className="flex-1 bg-carbon-950 border border-signal-500 rounded-xs px-2.5 py-2 font-mono text-sm text-sage-100"
                      style={{ outlineStyle: 'none' } as never}
                      accessibilityLabel={`Preço da gôndola de ${line.label}`}
                    />
                    <Pressable onPress={() => confirmPrice(line.id)} className="px-3 py-2 bg-signal-500 rounded-xs" accessibilityRole="button">
                      <Text className="font-mono-bold text-[11px] text-carbon-950">PEGUEI</Text>
                    </Pressable>
                    <Pressable onPress={() => setEditing(null)} hitSlop={8} className="px-1 py-2" accessibilityRole="button">
                      <Text className="font-mono text-[11px] text-sage-400">×</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View className="flex-row gap-2 mt-2.5">
                    <LineAction
                      label={line.expectedPrice !== undefined ? 'Peguei' : 'Digitar preço'}
                      icon={<Check size={12} color={PALETTE.carbon[950]} />}
                      primary
                      onPress={() => (line.expectedPrice !== undefined ? report(trip.take(line.id)) : openEditor(line))}
                    />
                    {line.expectedPrice !== undefined && (
                      <LineAction label="Outro preço" icon={<PencilLine size={12} color={PALETTE.sage[200]} />} onPress={() => openEditor(line)} />
                    )}
                    <LineAction label="Em falta" icon={<PackageX size={12} color={PALETTE.sage[200]} />} onPress={() => report(trip.missing(line.id))} />
                  </View>
                )}
              </View>
            ))}
          </View>

          {taken.length > 0 && (
            <>
              <SectionTitle text={`No carrinho • ${taken.length}`} />
              <View className="bg-carbon-850 border border-carbon-700 rounded-xs mb-5">
                {taken.map((line, i) => {
                  const cost = (line.paidPrice ?? 0) * line.packs;
                  const delta = line.expectedPrice !== undefined ? (line.paidPrice ?? 0) - line.expectedPrice : 0;
                  const suspicious = isSuspiciousPrice(line.productId, line.paidPrice ?? 0, priceIndex);
                  return (
                    <View key={line.id} className={`px-3 py-2.5 flex-row items-center ${i < taken.length - 1 ? 'border-b border-carbon-700/70' : ''}`}>
                      <ShoppingCart size={13} color={PALETTE.telemetry.ok} />
                      <View className="flex-1 px-2">
                        <Text className="font-sans text-xs text-sage-100" numberOfLines={1}>
                          {line.label}
                        </Text>
                        <Text className="font-mono text-[10px] text-sage-400">
                          {line.packs} × {formatBRL(line.paidPrice ?? 0)}
                          {Math.abs(delta) >= 0.01 && (
                            <Text className={delta < 0 ? 'text-telemetry-ok' : 'text-telemetry-alert'}>
                              {' '}
                              ({delta < 0 ? '−' : '+'}
                              {formatBRL(Math.abs(delta))})
                            </Text>
                          )}
                        </Text>
                        {suspicious && (
                          <Text className="font-mono-bold text-[9px] text-telemetry-warn mt-0.5">
                            CONFIRA: MUITO LONGE DA MEDIANA • NÃO VAI PARA A BASE
                          </Text>
                        )}
                      </View>
                      <Text className="font-mono-bold text-[11px] text-sage-200 mr-2">{formatBRL(cost)}</Text>
                      <UndoButton onPress={() => report(trip.reset(line.id))} label={line.label} />
                    </View>
                  );
                })}
              </View>
            </>
          )}

          {missing.length > 0 && (
            <>
              <SectionTitle text={`Em falta • ${missing.length}`} />
              <View className="bg-carbon-950 border border-dashed border-carbon-600 rounded-xs mb-5">
                {missing.map((line) => (
                  <View key={line.id} className="px-3 py-2 flex-row items-center">
                    <Text className="font-sans text-xs text-sage-500 flex-1" numberOfLines={1}>
                      {line.label}
                    </Text>
                    <UndoButton onPress={() => report(trip.reset(line.id))} label={line.label} />
                  </View>
                ))}
                <Text className="font-mono text-[10px] text-sage-500 px-3 pb-2">Continuam pendentes na lista.</Text>
              </View>
            </>
          )}

          <View className="gap-2.5">
            <CyberButton
              label="Finalizar compra"
              sublabel={`${totals.taken} item(ns) • ${formatBRL(totals.spent)}`}
              onPress={finish}
              disabled={totals.taken === 0}
              icon={<Check size={16} color={PALETTE.carbon[950]} />}
            />
            <CyberButton
              label={confirmCancel ? 'Tocar de novo para cancelar' : 'Cancelar compra'}
              sublabel="Nada é gravado"
              variant="danger"
              onPress={cancel}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionTitle({ text }: { text: string }) {
  return <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-2">{text}</Text>;
}

function LineAction({ label, icon, onPress, primary }: { label: string; icon: React.ReactNode; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className={`flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-xs border ${
        primary ? 'bg-signal-500 border-signal-400 active:bg-signal-600' : 'bg-carbon-900 border-carbon-600 active:border-signal-500'
      }`}
    >
      {icon}
      <Text className={`font-mono-bold text-[10px] uppercase tracking-[0.8px] ${primary ? 'text-carbon-950' : 'text-sage-200'}`}>{label}</Text>
    </Pressable>
  );
}

function UndoButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Desfazer ${label}`}>
      <RotateCcw size={13} color={PALETTE.sage[400]} />
    </Pressable>
  );
}
