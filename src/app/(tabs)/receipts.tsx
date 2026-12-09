import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronRight, FlaskConical, KeyRound, QrCode, Search } from 'lucide-react-native';
import { CyberButton, CyberInput, CyberPanel, SectionHeader, TelemetryStrip } from '@/components/ui';
import { useNfce } from '@/context/NfceContext';
import { demoChave } from '@/domain/nfce/demo';
import { formatBRL } from '@/domain/units';
import { PALETTE } from '@/theme/tokens';

export default function ReceiptsScreen() {
  const router = useRouter();
  const { receipts, stats } = useNfce();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  function openReview(value: string) {
    if (!value.trim()) {
      setError('Digite os 44 números da chave ou cole o link do QR Code.');
      return;
    }
    setError(null);
    router.push({ pathname: '/nfce/review', params: { code: value.trim() } });
    setCode('');
  }

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-[520px] self-center">
          <SectionHeader
            overline="Módulo 03 // NFC-e SEFAZ-RS"
            rightMeta={`${receipts.length} NOTAS`}
            title="Notas"
            subtitle="Leia o QR Code do cupom e alimente os preços reais de Pelotas"
            showLogo
          />

          <View className="mb-5">
            <TelemetryStrip
              brandTitle="Leitor NFC-e"
              brandSubtitle="Consulta pública SEFAZ-RS"
              systemCode="SCAN // QR"
              cells={[
                { value: String(stats.scannedReceipts), label: 'Notas lidas' },
                { value: formatBRL(stats.monthlySavings).replace('R$ ', ''), unit: 'R$', label: 'Economia mês' },
                { value: `${stats.trustScore}%`, label: 'Confiabilidade' },
              ]}
            />
          </View>

          <CyberButton
            label="Escanear QR Code"
            sublabel="Aponte a câmera para o QR do cupom fiscal"
            rightCode="SCAN"
            icon={<QrCode size={18} color={PALETTE.carbon[950]} />}
            onPress={() => router.push('/nfce/scan')}
            className="mb-4"
          />

          <CyberPanel variant="carbon" tag="Sem câmera?" code="KEY.44" className="mb-4">
            <CyberInput
              label="Chave de acesso ou link do QR"
              fieldCode="44 DÍGITOS"
              placeholder="4325 1211 1111 ..."
              value={code}
              onChangeText={(t) => {
                setCode(t);
                setError(null);
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              onSubmitEditing={() => openReview(code)}
              error={error ?? undefined}
              hint="A chave fica impressa abaixo do QR Code, em blocos de 4 números."
              icon={<KeyRound size={15} color={PALETTE.sage[400]} />}
            />
            <CyberButton
              variant="outline"
              label="Consultar nota"
              rightCode="SEFAZ"
              icon={<Search size={16} color={PALETTE.sage[200]} />}
              onPress={() => openReview(code)}
            />
          </CyberPanel>

          <Pressable
            onPress={() => router.push({ pathname: '/nfce/review', params: { code: demoChave() } })}
            className="flex-row items-center gap-2 mb-6 px-1"
          >
            <FlaskConical size={14} color={PALETTE.sage[400]} />
            <Text className="font-mono text-[11px] text-sage-400 underline">
              Testar com uma nota de exemplo (mercado fictício)
            </Text>
          </Pressable>

          <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-3">
            Notas lidas
          </Text>

          {receipts.length === 0 ? (
            <View className="bg-carbon-950 border border-dashed border-carbon-600 rounded-xs p-5">
              <Text className="font-mono text-xs text-sage-400 text-center leading-relaxed">
                Nenhuma nota ainda. Cada cupom lido atualiza os preços dos mercados no seu raio.
              </Text>
            </View>
          ) : (
            <View className="gap-2.5">
              {receipts.map((r) => {
                const matched = r.lines.filter((l) => l.status === 'matched').length;
                return (
                  <Pressable
                    key={r.chave}
                    onPress={() => router.push({ pathname: '/nfce/[chave]', params: { chave: r.chave } })}
                    className="bg-carbon-850 border border-carbon-700 rounded-xs p-4 flex-row items-center active:bg-carbon-800"
                  >
                    <View className="flex-1 pr-3">
                      <Text className="font-display text-sm text-sage-100 uppercase tracking-[0.6px]" numberOfLines={1}>
                        {r.storeName}
                      </Text>
                      <Text className="font-mono text-[11px] text-sage-400 mt-0.5">
                        {new Date(r.issuedAt).toLocaleDateString('pt-BR')} • {formatBRL(r.total)} • {matched}/{r.lines.length} itens na base
                      </Text>
                      {r.savings > 0 && (
                        <Text className="font-mono-bold text-[11px] text-telemetry-ok mt-1">
                          Economizou {formatBRL(r.savings)} vs. mediana da cidade
                        </Text>
                      )}
                    </View>
                    <ChevronRight size={18} color={PALETTE.signal[500]} />
                  </Pressable>
                );
              })}
            </View>
          )}

          <Text className="font-sans text-[11px] text-sage-500 mt-5 leading-relaxed">
            O CPF impresso no cupom nunca é lido nem guardado. Os preços ficam neste aparelho; o envio para a malha
            colaborativa chega com o backend.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
