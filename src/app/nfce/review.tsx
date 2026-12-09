import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, Check, CircleSlash, MapPin, RotateCcw, Save, Search, Store as StoreIcon } from 'lucide-react-native';
import { CyberButton, CyberPanel, SectionHeader } from '@/components/ui';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { useAppSession } from '@/context/AppSessionContext';
import { useNfce } from '@/context/NfceContext';
import { useShopping } from '@/context/ShoppingContext';
import { getGeneric, searchCatalog, type PackUnit, type RefUnit } from '@/domain/catalog';
import { NfceError, formatChave, formatCnpj, parseQrContent, type QrInfo } from '@/domain/nfce/chave';
import { matchItem, type ItemMatch } from '@/domain/nfce/match';
import type { ParsedNfce, ParsedNfceItem } from '@/domain/nfce/parse';
import { buildIngest, resolveStore, validateParsed } from '@/domain/nfce/receipts';
import { findStoreByCnpj } from '@/domain/stores';
import { formatBRL, formatQty } from '@/domain/units';
import { fetchNfce } from '@/features/nfce/nfce-client';
import { PALETTE, PELOTAS_SECTORS, type PelotasSectorId } from '@/theme/tokens';

type DecisionState = 'auto' | 'pending' | 'confirmed' | 'ignored';

interface Decision {
  item: ParsedNfceItem;
  match: ItemMatch;
  state: DecisionState;
  genericKey?: string;
  size?: number;
  packUnit?: PackUnit;
}

type Phase =
  | { kind: 'loading'; step: string }
  | { kind: 'error'; message: string; retry: boolean }
  | { kind: 'review' }
  | { kind: 'saving' };

const SIZE_CHIPS: Record<RefUnit, { size: number; unit: PackUnit }[]> = {
  kg: [
    { size: 200, unit: 'g' },
    { size: 500, unit: 'g' },
    { size: 1, unit: 'kg' },
    { size: 2, unit: 'kg' },
    { size: 5, unit: 'kg' },
  ],
  L: [
    { size: 500, unit: 'ml' },
    { size: 1, unit: 'L' },
    { size: 1.5, unit: 'L' },
    { size: 2, unit: 'L' },
  ],
  un: [
    { size: 1, unit: 'un' },
    { size: 4, unit: 'un' },
    { size: 6, unit: 'un' },
    { size: 12, unit: 'un' },
    { size: 30, unit: 'un' },
  ],
};

const fitsRef = (unit: PackUnit | undefined, ref: RefUnit) =>
  !!unit && ((ref === 'kg' && (unit === 'kg' || unit === 'g')) || (ref === 'L' && (unit === 'L' || unit === 'ml')) || (ref === 'un' && unit === 'un'));

function initialDecision(item: ParsedNfceItem, match: ItemMatch): Decision {
  const base = { item, match, genericKey: match.genericKey, size: match.size, packUnit: match.packUnit };
  if (match.status === 'auto') return { ...base, state: 'auto' };
  if (match.status === 'confirm') return { ...base, state: 'pending' };
  return { ...base, genericKey: undefined, state: 'ignored' };
}

export default function ReviewScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const { user } = useAppSession();
  const nfce = useNfce();
  const { priceIndex } = useShopping();

  const [phase, setPhase] = useState<Phase>({ kind: 'loading', step: 'Validando chave de acesso…' });
  const [attempt, setAttempt] = useState(0);
  const [qr, setQr] = useState<QrInfo | null>(null);
  const [parsed, setParsed] = useState<ParsedNfce | null>(null);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [sector, setSector] = useState<PelotasSectorId>(user?.sector ?? 'centro');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const info = parseQrContent(String(code ?? ''));
        if (!alive) return;
        setQr(info);
        setPhase({ kind: 'loading', step: 'Consultando a SEFAZ-RS…' });
        const result = await fetchNfce(info);
        validateParsed(result, info.chave, nfce.receipts);
        if (!alive) return;
        setParsed(result);
        setDecisions(result.items.map((item) => initialDecision(item, matchItem(item, result.store.cnpj))));
        setPhase({ kind: 'review' });
      } catch (err) {
        if (!alive) return;
        if (err instanceof NfceError) {
          if (err.kind === 'rejected') nfce.recordRejection();
          setPhase({ kind: 'error', message: err.message, retry: err.kind === 'network' });
        } else {
          setPhase({ kind: 'error', message: 'Não foi possível ler esta nota.', retry: true });
        }
      }
    })();
    return () => {
      alive = false;
    };
    // Recarrega só quando o código muda ou o usuário pede nova tentativa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, attempt]);

  const counts = useMemo(() => {
    const c = { auto: 0, pending: 0, confirmed: 0, ignored: 0 };
    for (const d of decisions) c[d.state]++;
    return c;
  }, [decisions]);

  const knownStore = parsed ? findStoreByCnpj(parsed.store.cnpj) : undefined;

  function update(index: number, patch: Partial<Decision>) {
    setDecisions((cur) => cur.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  function save() {
    if (!parsed || !qr) return;
    setPhase({ kind: 'saving' });
    const { store, isNew } = resolveStore(parsed, sector);
    const result = buildIngest(
      qr.chave,
      parsed,
      decisions.map((d) => ({
        item: d.item,
        match: d.match,
        genericKey: d.genericKey,
        size: d.size,
        packUnit: d.packUnit,
        ignored: d.state === 'ignored' || d.state === 'pending',
      })),
      store,
      isNew,
      priceIndex
    );
    nfce.ingest(result);
    router.replace({ pathname: '/nfce/[chave]', params: { chave: qr.chave, saved: '1' } });
  }

  // ---------- Estados de carregamento / erro ----------
  if (phase.kind === 'loading' || phase.kind === 'saving') {
    return (
      <SafeAreaView className="flex-1 bg-carbon-900 px-5 pt-4">
        <View className="w-full max-w-[520px] self-center flex-1">
          <ScreenTopBar label="Notas" fallback="/(tabs)/receipts" />
          <View className="flex-1 items-center justify-center gap-3">
            <ActivityIndicator color={PALETTE.signal[500]} />
            <Text className="font-mono text-xs text-sage-300">
              {phase.kind === 'saving' ? 'Gravando preços…' : phase.step}
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (phase.kind === 'error' || !parsed || !qr) {
    const message = phase.kind === 'error' ? phase.message : 'Nota indisponível.';
    const retry = phase.kind === 'error' && phase.retry;
    return (
      <SafeAreaView className="flex-1 bg-carbon-900 px-5 pt-4">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label="Notas" fallback="/(tabs)/receipts" />
          <SectionHeader overline="Leitura NFC-e" rightMeta="ERRO" title="Nota não aceita" />
          <View className="bg-signal-950 border border-telemetry-alert/60 rounded-xs p-4 mb-4 flex-row gap-2.5">
            <AlertTriangle size={16} color={PALETTE.telemetry.alert} />
            <Text className="font-sans text-sm text-sage-100 flex-1 leading-relaxed">{message}</Text>
          </View>
          <View className="gap-2.5">
            {retry && (
              <CyberButton
                label="Tentar de novo"
                rightCode="RETRY"
                icon={<RotateCcw size={16} color={PALETTE.carbon[950]} />}
                onPress={() => {
                  setPhase({ kind: 'loading', step: 'Consultando a SEFAZ-RS…' });
                  setAttempt((a) => a + 1);
                }}
              />
            )}
            <CyberButton variant="outline" label="Voltar para Notas" rightCode="BACK" onPress={() => router.replace('/(tabs)/receipts')} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ---------- Revisão ----------
  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label="Notas" meta="REVISÃO" fallback="/(tabs)/receipts" />
          <SectionHeader
            overline="Conferir Nota"
            rightMeta={parsed.issuedAt ? new Date(parsed.issuedAt).toLocaleDateString('pt-BR') : 'NFC-E'}
            title={parsed.store.name}
            subtitle={`${parsed.items.length} itens • ${formatBRL(parsed.total)}${parsed.discount ? ` (desconto ${formatBRL(parsed.discount)})` : ''}`}
          />

          {/* Mercado */}
          <CyberPanel variant="carbon" tag="Mercado" code={knownStore ? 'BASE' : 'NOVO'} showStripes className="mb-4">
            <View className="flex-row items-start gap-2">
              <StoreIcon size={15} color={PALETTE.signal[500]} />
              <View className="flex-1">
                <Text className="font-sans-semibold text-sm text-sage-100">{knownStore?.name ?? parsed.store.name}</Text>
                <Text className="font-mono text-[10px] text-sage-400 mt-0.5">
                  CNPJ {formatCnpj(parsed.store.cnpj)} • {parsed.store.address} • {parsed.store.city}
                </Text>
              </View>
            </View>
            {!knownStore && (
              <View className="mt-3 pt-3 border-t border-carbon-700">
                <View className="flex-row items-center gap-1.5 mb-2">
                  <MapPin size={12} color={PALETTE.sage[300]} />
                  <Text className="font-mono text-[10px] uppercase tracking-[1.2px] text-sage-300">
                    Mercado novo — em qual bairro fica?
                  </Text>
                </View>
                <View className="flex-row flex-wrap gap-2">
                  {PELOTAS_SECTORS.map((s) => (
                    <Pressable
                      key={s.id}
                      onPress={() => setSector(s.id)}
                      className={`px-2.5 py-1.5 rounded-xs border ${sector === s.id ? 'bg-signal-500 border-signal-400' : 'bg-carbon-950 border-carbon-700'}`}
                    >
                      <Text className={`font-mono-medium text-[11px] ${sector === s.id ? 'text-carbon-950' : 'text-sage-300'}`}>{s.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text className="font-sans text-[11px] text-sage-500 mt-2">
                  Usado para calcular a distância até o mercado (sem GPS por enquanto).
                </Text>
              </View>
            )}
          </CyberPanel>

          {/* Resumo */}
          <View className="flex-row gap-2 mb-4">
            {[
              { label: 'Auto', value: counts.auto, cls: 'text-telemetry-ok' },
              { label: 'Confirmar', value: counts.pending, cls: counts.pending ? 'text-telemetry-warn' : 'text-sage-400' },
              { label: 'Confirmados', value: counts.confirmed, cls: 'text-sage-100' },
              { label: 'Ignorados', value: counts.ignored, cls: 'text-sage-400' },
            ].map((c) => (
              <View key={c.label} className="flex-1 bg-carbon-850 border border-carbon-700 rounded-xs py-2 items-center">
                <Text className={`font-display text-lg ${c.cls}`}>{c.value}</Text>
                <Text className="font-mono text-[9px] uppercase text-sage-400">{c.label}</Text>
              </View>
            ))}
          </View>

          {/* Itens */}
          <View className="bg-carbon-850 border border-carbon-700 rounded-xs mb-5">
            {decisions.map((d, i) => (
              <DecisionRow
                key={d.item.index}
                decision={d}
                last={i === decisions.length - 1}
                editing={editing === i}
                onEdit={() => setEditing(editing === i ? null : i)}
                onChange={(patch) => update(i, patch)}
                onDone={() => setEditing(null)}
              />
            ))}
          </View>

          {counts.pending > 0 && (
            <Text className="font-mono text-[11px] text-telemetry-warn mb-3">
              ! Confirme ou ignore os {counts.pending} item(ns) marcados para gravar a nota.
            </Text>
          )}
          <CyberButton
            label="Gravar nota"
            sublabel={`${counts.auto + counts.confirmed} preço(s) entram na base`}
            rightCode="SAVE"
            disabled={counts.pending > 0}
            icon={<Save size={16} color={PALETTE.carbon[950]} />}
            onPress={save}
          />
          <Text className="font-mono text-[10px] text-sage-500 mt-4 text-center">{formatChave(qr.chave)}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const STATE_CHIP: Record<DecisionState, { label: string; bg: string; text: string }> = {
  auto: { label: 'AUTO', bg: 'bg-sage-900', text: 'text-telemetry-ok' },
  pending: { label: 'CONFIRMAR', bg: 'bg-signal-950', text: 'text-telemetry-warn' },
  confirmed: { label: 'OK', bg: 'bg-sage-900', text: 'text-sage-100' },
  ignored: { label: 'IGNORADO', bg: 'bg-carbon-800', text: 'text-sage-500' },
};

function DecisionRow({
  decision: d,
  last,
  editing,
  onEdit,
  onChange,
  onDone,
}: {
  decision: Decision;
  last: boolean;
  editing: boolean;
  onEdit: () => void;
  onChange: (patch: Partial<Decision>) => void;
  onDone: () => void;
}) {
  const [query, setQuery] = useState('');
  const generic = d.genericKey ? getGeneric(d.genericKey) : undefined;
  const chip = STATE_CHIP[d.state];
  const soldByWeight = d.item.unit === 'KG';
  const sizeOk = generic ? fitsRef(d.packUnit, generic.refUnit) && !!d.size : false;
  const hits = useMemo(() => searchCatalog(query, 20).filter((h) => h.kind === 'generic').slice(0, 6), [query]);

  function chooseGeneric(key: string) {
    const g = getGeneric(key)!;
    // Item a peso já tem embalagem de 1 kg; senão mantém o tamanho da descrição se compatível.
    const keep = fitsRef(d.packUnit, g.refUnit) ? { size: d.size, packUnit: d.packUnit } : soldByWeight && g.refUnit === 'kg' ? { size: 1, packUnit: 'kg' as PackUnit } : { size: undefined, packUnit: undefined };
    onChange({ genericKey: key, ...keep });
    setQuery('');
  }

  return (
    <View className={`${last ? '' : 'border-b border-carbon-700/70'}`}>
      <Pressable onPress={onEdit} className="px-3 py-2.5 flex-row items-start active:bg-carbon-800">
        <View className="flex-1 pr-2">
          <Text className={`font-sans-semibold text-[13px] ${d.state === 'ignored' ? 'text-sage-500' : 'text-sage-100'}`} numberOfLines={2}>
            {d.item.description}
          </Text>
          <Text className="font-mono text-[10px] text-sage-400 mt-0.5">
            {String(d.item.quantity).replace('.', ',')} {d.item.unit} × {formatBRL(d.item.unitPrice)} = {formatBRL(d.item.total)}
          </Text>
          {generic && d.state !== 'ignored' ? (
            <Text className="font-mono text-[10px] text-signal-500 mt-0.5" numberOfLines={1}>
              → {generic.label}
              {d.size && d.packUnit ? ` • ${soldByWeight ? 'a granel (R$/kg)' : formatQty(d.size, d.packUnit)}` : ' • tamanho?'}
            </Text>
          ) : (
            <Text className="font-mono text-[10px] text-sage-500 mt-0.5">{d.match.reason}</Text>
          )}
        </View>
        <View className={`px-1.5 py-0.5 rounded-[2px] ${chip.bg}`}>
          <Text className={`font-mono-bold text-[9px] tracking-[0.8px] ${chip.text}`}>{chip.label}</Text>
        </View>
      </Pressable>

      {(editing || d.state === 'pending') && (
        <View className="px-3 pb-3 pt-1 bg-carbon-950 border-t border-carbon-700/70">
          {d.state === 'pending' && <Text className="font-mono text-[10px] text-telemetry-warn mb-2">{d.match.reason}</Text>}

          {/* Trocar item genérico */}
          <View className="flex-row items-center bg-carbon-850 border border-carbon-700 rounded-xs mb-2">
            <View className="pl-2.5">
              <Search size={13} color={PALETTE.sage[400]} />
            </View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={generic ? `Trocar "${generic.label}"…` : 'Qual item do catálogo é este?'}
              placeholderTextColor={PALETTE.sage[500]}
              className="flex-1 px-2.5 py-2 font-sans text-xs text-sage-100"
              style={{ outlineStyle: 'none' } as never}
            />
          </View>
          {query ? (
            <View className="flex-row flex-wrap gap-1.5 mb-2">
              {hits.length ? (
                hits.map((h) => (
                  <Pressable
                    key={h.generic.key}
                    onPress={() => chooseGeneric(h.generic.key)}
                    className="px-2 py-1 bg-carbon-850 border border-carbon-600 rounded-xs active:border-signal-500"
                  >
                    <Text className="font-mono-medium text-[11px] text-sage-200">{h.generic.label}</Text>
                  </Pressable>
                ))
              ) : (
                <Text className="font-mono text-[10px] text-sage-500">Nada no catálogo. Ignore o item.</Text>
              )}
            </View>
          ) : null}

          {/* Tamanho da embalagem */}
          {generic && !soldByWeight && (
            <View className="mb-2">
              <Text className="font-mono text-[10px] uppercase tracking-[1px] text-sage-400 mb-1.5">Embalagem</Text>
              <View className="flex-row flex-wrap gap-1.5">
                {SIZE_CHIPS[generic.refUnit].map((c) => {
                  const active = d.size === c.size && d.packUnit === c.unit;
                  return (
                    <Pressable
                      key={`${c.size}${c.unit}`}
                      onPress={() => onChange({ size: c.size, packUnit: c.unit })}
                      className={`px-2 py-1 rounded-xs border ${active ? 'bg-signal-500 border-signal-400' : 'bg-carbon-850 border-carbon-600'}`}
                    >
                      <Text className={`font-mono-bold text-[11px] ${active ? 'text-carbon-950' : 'text-sage-200'}`}>{formatQty(c.size, c.unit)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <View className="flex-row gap-2 mt-1">
            <Pressable
              disabled={!generic || !sizeOk}
              onPress={() => {
                onChange({ state: d.state === 'auto' && d.genericKey === d.match.genericKey ? 'auto' : 'confirmed' });
                onDone();
              }}
              className={`flex-1 flex-row items-center justify-center gap-1.5 py-2 rounded-xs bg-signal-500 ${!generic || !sizeOk ? 'opacity-40' : ''}`}
            >
              <Check size={13} color={PALETTE.carbon[950]} />
              <Text className="font-mono-bold text-[10px] tracking-[1px] text-carbon-950">CONFIRMAR</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onChange({ state: 'ignored' });
                onDone();
              }}
              className="flex-1 flex-row items-center justify-center gap-1.5 py-2 rounded-xs border border-carbon-600"
            >
              <CircleSlash size={13} color={PALETTE.sage[300]} />
              <Text className="font-mono-bold text-[10px] tracking-[1px] text-sage-300">IGNORAR</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
