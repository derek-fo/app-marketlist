import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, ListChecks, Trash2 } from 'lucide-react-native';
import { CyberButton, CyberPanel, SectionHeader } from '@/components/ui';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { useNfce } from '@/context/NfceContext';
import { getGeneric } from '@/domain/catalog';
import { formatChave } from '@/domain/nfce/chave';
import { getStore } from '@/domain/stores';
import { formatBRL } from '@/domain/units';
import { PALETTE } from '@/theme/tokens';

export default function ReceiptDetailScreen() {
  const { chave, saved } = useLocalSearchParams<{ chave: string; saved?: string }>();
  const router = useRouter();
  const { getReceipt, removeReceipt } = useNfce();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const receipt = getReceipt(chave);

  if (!receipt) {
    return (
      <SafeAreaView className="flex-1 bg-carbon-900 px-5 pt-4">
        <ScreenTopBar label="Notas" fallback="/(tabs)/receipts" />
        <Text className="font-mono text-sm text-sage-300">Nota não encontrada.</Text>
      </SafeAreaView>
    );
  }

  const store = getStore(receipt.storeId);
  const matched = receipt.lines.filter((l) => l.status === 'matched');
  const ignored = receipt.lines.filter((l) => l.status === 'ignored');

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12">
        <View className="w-full max-w-[520px] self-center">
          <ScreenTopBar label="Notas" meta="NFC-E" fallback="/(tabs)/receipts" />

          {saved === '1' && (
            <View className="bg-sage-900 border border-telemetry-ok/60 rounded-xs px-3.5 py-2.5 mb-4 flex-row items-center gap-2">
              <Check size={15} color={PALETTE.telemetry.ok} />
              <Text className="font-mono text-xs text-telemetry-ok flex-1">
                [OK] NOTA GRAVADA • {matched.length} PREÇO(S) NA BASE
              </Text>
            </View>
          )}

          <SectionHeader
            overline="Nota Fiscal de Consumidor"
            rightMeta={new Date(receipt.issuedAt).toLocaleDateString('pt-BR')}
            title={receipt.storeName}
            subtitle={`${formatBRL(receipt.total)} • ${receipt.lines.length} itens${store?.learned ? ' • mercado novo na base' : ''}`}
          />

          {receipt.savings > 0 && (
            <CyberPanel variant="sage" showStripes code="ECO" tag="Economia" className="mb-4">
              <Text className="font-display text-3xl text-carbon-950 tracking-tight">{formatBRL(receipt.savings)}</Text>
              <Text className="font-mono text-[10px] text-carbon-950/80 mt-1">
                abaixo da mediana da cidade nos itens reconhecidos
              </Text>
            </CyberPanel>
          )}

          <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-2">
            Preços gravados ({matched.length})
          </Text>
          <View className="bg-carbon-850 border border-carbon-700 rounded-xs mb-4">
            {matched.map((l, i) => (
              <View key={l.index} className={`px-3 py-2.5 flex-row ${i < matched.length - 1 ? 'border-b border-carbon-700/70' : ''}`}>
                <View className="flex-1 pr-2">
                  <Text className="font-sans text-xs text-sage-100" numberOfLines={1}>
                    {l.description}
                  </Text>
                  <Text className="font-mono text-[10px] text-signal-500">→ {l.genericKey ? getGeneric(l.genericKey)?.label : ''}</Text>
                </View>
                <Text className="font-mono-bold text-[11px] text-sage-200">
                  {formatBRL(l.unitPrice)}
                  {l.unit === 'KG' ? '/kg' : ''}
                </Text>
              </View>
            ))}
            {matched.length === 0 && <Text className="font-mono text-[11px] text-sage-500 p-3">Nenhum item reconhecido.</Text>}
          </View>

          {ignored.length > 0 && (
            <>
              <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-500 mb-2">
                Fora da base ({ignored.length})
              </Text>
              <View className="mb-5">
                {ignored.map((l) => (
                  <Text key={l.index} className="font-mono text-[11px] text-sage-500 py-0.5" numberOfLines={1}>
                    {l.description} • {formatBRL(l.total)}
                  </Text>
                ))}
              </View>
            </>
          )}

          <View className="gap-2.5">
            <CyberButton
              variant="outline"
              label="Ver listas"
              sublabel="Comparações já usam os preços novos"
              rightCode="LST"
              icon={<ListChecks size={16} color={PALETTE.sage[200]} />}
              onPress={() => router.push('/(tabs)/lists')}
            />
            <CyberButton
              variant="danger"
              label={confirmDelete ? 'Tocar de novo para excluir' : 'Excluir nota'}
              sublabel="Remove a nota e os preços que ela gerou"
              rightCode="DEL"
              icon={<Trash2 size={16} color={PALETTE.telemetry.alert} />}
              onPress={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                removeReceipt(receipt.chave);
                router.replace('/(tabs)/receipts');
              }}
            />
          </View>

          <Text className="font-mono text-[10px] text-sage-500 mt-5 text-center">{formatChave(receipt.chave)}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
