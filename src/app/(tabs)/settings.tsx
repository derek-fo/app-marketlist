import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  Compass,
  Crosshair,
  MapPin,
  RefreshCw,
  Lock,
  Palette,
  RotateCcw,
  Sliders,
} from 'lucide-react-native';
import {
  CyberButton,
  CyberPanel,
  CyberSwitch,
  SectionHeader,
} from '@/components/ui';
import { SortPriority, useAppSession } from '@/context/AppSessionContext';
import { TRAVEL_COST_PER_KM } from '@/domain/compare';
import { useLocation } from '@/context/LocationContext';
import { GPS_MAX_ACCURACY_M, GPS_MAX_AGE_MIN, PELOTAS_MAX_KM, nearestSector } from '@/domain/geo';
import {
  PALETTE,
  SEARCH_RADIUS_OPTIONS,
  SearchRadiusKm,
  THEME_PRESETS,
  isActiveTheme,
  PELOTAS_SECTORS,
} from '@/theme/tokens';

const RADIUS_DESCRIPTIONS: Record<SearchRadiusKm, string> = {
  1: 'Mercados de bairro e conveniências a distância de caminhada.',
  3: 'Entorno próximo — ideal para compras rápidas do dia a dia.',
  5: 'Equilíbrio urbano recomendado para cobrir grandes redes em Pelotas.',
  10: 'Inclui atacarejos e hipermercados em bairros adjacentes.',
  20: 'Cobertura total da malha urbana de Pelotas + Laranjal.',
};

const SORT_OPTIONS: {
  id: SortPriority;
  code: string;
  title: string;
  description: string;
}[] = [
  {
    id: 'total-price',
    code: 'ORD.01',
    title: 'Menor Valor Total da Lista',
    description: 'Compara a soma da cesta em cada mercado (faltantes estimados pela mediana da cidade).',
  },
  {
    id: 'balanced',
    code: 'ORD.02',
    title: 'Equilíbrio Preço × Distância',
    description: `Soma ao total R$ ${TRAVEL_COST_PER_KM.toFixed(2).replace('.', ',')} por km de ida e volta até o mercado.`,
  },
  {
    id: 'closest',
    code: 'ORD.03',
    title: 'Mercado Mais Próximo',
    description: 'Prioriza menor distância dentro do raio selecionado.',
  },
];

const PRICE_AGE_OPTIONS: (3 | 7 | 14)[] = [3, 7, 14];

export default function SettingsScreen() {
  const { user, settings, updateSettings, resetSettings } = useAppSession();
  const location = useLocation();
  const sector = PELOTAS_SECTORS.find((s) => s.id === user?.sector) ?? PELOTAS_SECTORS[0];
  const gpsMode = settings.originMode === 'gps';
  const gpsStatusText = !gpsMode
    ? null
    : location.status === 'locating'
      ? 'Buscando posição…'
      : location.origin.source === 'gps'
        ? `Usando GPS • perto de ${nearestSector(location.origin.position).label}${location.fix?.accuracyM ? ` • ±${Math.round(location.fix.accuracyM)} m` : ''}`
        : `GPS indisponível (${location.origin.fallbackReason ?? 'sem posição'}) • usando o bairro ${sector.label}`;
  const [resetBanner, setResetBanner] = useState(false);

  async function handleReset() {
    await resetSettings();
    setResetBanner(true);
    setTimeout(() => setResetBanner(false), 2800);
  }

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12">
        <View className="w-full max-w-[520px] self-center">
          <SectionHeader
            overline="Parâmetros Operacionais"
            rightMeta="CFG // V0.1"
            title="Configurações"
            subtitle="Raio de busca, motor de comparação, LGPD e estética"
            showLogo
          />

          {resetBanner && (
            <View className="bg-sage-900 border border-telemetry-ok/60 rounded-xs px-3.5 py-2.5 mb-4 flex-row items-center gap-2">
              <Check size={15} color={PALETTE.telemetry.ok} />
              <Text className="font-mono text-xs text-telemetry-ok">
                [OK] PARÂMETROS RESTAURADOS PARA O PADRÃO (5 KM)
              </Text>
            </View>
          )}

          {/* 00 // Origem das distâncias */}
          <CyberPanel variant="carbon" tag="00 // Origem das Distâncias" code="GEO.ORG" className="mb-5">
            <View className="flex-row gap-2 mb-3">
              {[
                { id: 'sector' as const, title: 'Bairro do perfil', sub: sector.label, icon: MapPin },
                { id: 'gps' as const, title: 'GPS', sub: 'Posição atual', icon: Crosshair },
              ].map((opt) => {
                const active = settings.originMode === opt.id;
                const Icon = opt.icon;
                return (
                  <Pressable
                    key={opt.id}
                    accessibilityRole="radio"
                    aria-checked={active}
                    onPress={() => (opt.id === 'gps' ? void location.enableGps() : location.disableGps())}
                    className={`flex-1 p-3 rounded-xs border ${active ? 'bg-signal-950 border-signal-500' : 'bg-carbon-950 border-carbon-700'}`}
                  >
                    <View className="flex-row items-center gap-1.5 mb-0.5">
                      <Icon size={14} color={active ? PALETTE.signal[500] : PALETTE.sage[300]} />
                      <Text className={`font-sans-semibold text-sm ${active ? 'text-signal-500' : 'text-sage-100'}`}>{opt.title}</Text>
                    </View>
                    <Text className="font-mono text-[10px] text-sage-400">{opt.sub}</Text>
                  </Pressable>
                );
              })}
            </View>
            {gpsStatusText && (
              <View className="flex-row items-center gap-2 mb-2.5">
                <Text
                  className={`font-mono text-[11px] flex-1 ${location.origin.source === 'gps' ? 'text-telemetry-ok' : 'text-telemetry-warn'}`}
                >
                  {gpsStatusText}
                </Text>
                <Pressable onPress={() => void location.refresh()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Atualizar posição">
                  <RefreshCw size={14} color={PALETTE.signal[500]} />
                </Pressable>
              </View>
            )}
            <Text className="font-sans text-xs text-sage-400 leading-relaxed">
              O GPS só é usado com precisão até {GPS_MAX_ACCURACY_M} m, posição de até {GPS_MAX_AGE_MIN} min e dentro de {PELOTAS_MAX_KM} km
              do centro de Pelotas; senão, vale o bairro. A posição fica só na memória do aparelho, arredondada para ~100 m, e nunca é gravada.
            </Text>
          </CyberPanel>

          {/* 01 // Search Radius Module */}
          <CyberPanel
            variant="carbon"
            tag="01 // Raio de Busca Geográfica"
            code="GEO.RAD"
            showStripes
            className="mb-5"
          >
            <View className="flex-row items-baseline justify-between mb-3">
              <View className="flex-row items-center gap-2">
                <Compass size={16} color={PALETTE.signal[500]} />
                <Text className="font-sans-semibold text-sm text-sage-100">
                  Alcance a partir da sua posição
                </Text>
              </View>
              <Text className="font-display text-2xl text-signal-500">
                {settings.searchRadiusKm} km
              </Text>
            </View>

            {/* Segmented tactile radius selector */}
            <View className="flex-row gap-2 mb-3">
              {SEARCH_RADIUS_OPTIONS.map((km) => {
                const active = settings.searchRadiusKm === km;
                return (
                  <Pressable
                    key={km}
                    onPress={() => updateSettings('searchRadiusKm', km)}
                    className={`flex-1 py-2.5 rounded-xs border items-center justify-center ${
                      active
                        ? 'bg-signal-500 border-signal-400'
                        : 'bg-carbon-950 border-carbon-700'
                    }`}
                  >
                    <Text
                      className={`font-mono-bold text-xs ${
                        active ? 'text-carbon-950' : 'text-sage-200'
                      }`}
                    >
                      {km}km
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Visual scale bar */}
            <View className="h-1.5 bg-carbon-950 rounded-full overflow-hidden mb-2.5 border border-carbon-700">
              <View
                className="h-full bg-signal-500"
                style={{
                  width: `${
                    ((SEARCH_RADIUS_OPTIONS.indexOf(settings.searchRadiusKm) + 1) /
                      SEARCH_RADIUS_OPTIONS.length) *
                    100
                  }%`,
                }}
              />
            </View>

            <Text className="font-sans text-xs text-sage-400 leading-relaxed">
              {RADIUS_DESCRIPTIONS[settings.searchRadiusKm]}
            </Text>
          </CyberPanel>

          {/* 02 // Comparison Engine & Price Freshness */}
          <CyberPanel
            variant="carbon"
            tag="02 // Motor de Comparação"
            code="CMP.ENG"
            className="mb-5"
          >
            <View className="flex-row items-center gap-2 mb-3">
              <Sliders size={15} color={PALETTE.sage[200]} />
              <Text className="font-sans-semibold text-sm text-sage-100">
                Ordenação dos Supermercados
              </Text>
            </View>

            <View className="gap-2 mb-5">
              {SORT_OPTIONS.map((opt) => {
                const selected = settings.sortPriority === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => updateSettings('sortPriority', opt.id)}
                    className={`p-3 rounded-xs border flex-row items-start justify-between ${
                      selected
                        ? 'bg-signal-950 border-signal-500'
                        : 'bg-carbon-950 border-carbon-700'
                    }`}
                  >
                    <View className="flex-1 pr-3">
                      <View className="flex-row items-center gap-2">
                        <Text className="font-mono-bold text-[10px] text-signal-500">
                          {opt.code}
                        </Text>
                        <Text className="font-sans-semibold text-xs text-sage-100">
                          {opt.title}
                        </Text>
                      </View>
                      <Text className="font-sans text-xs text-sage-400 mt-1">
                        {opt.description}
                      </Text>
                    </View>
                    <View
                      className={`w-4 h-4 rounded-xs border items-center justify-center mt-0.5 ${
                        selected
                          ? 'bg-signal-500 border-signal-400'
                          : 'border-carbon-600'
                      }`}
                    >
                      {selected && (
                        <Check size={11} color={PALETTE.carbon[950]} />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <View className="mb-4 -mt-2">
              <CyberSwitch
                code="ABR"
                label="Só mercados abertos agora"
                description="Ignora na comparação mercados fora do horário de funcionamento."
                value={settings.onlyOpenStores}
                onValueChange={(val) => updateSettings('onlyOpenStores', val)}
              />
            </View>

            {/* Price Freshness Threshold */}
            <View className="pt-3.5 border-t border-carbon-700">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="font-mono-medium text-[11px] uppercase tracking-[1.2px] text-sage-300">
                  Janela de Validade do Preço (NFC-e)
                </Text>
                <Text className="font-mono-bold text-xs text-sage-200">
                  ATÉ {settings.maxPriceAgeDays} DIAS
                </Text>
              </View>
              <View className="flex-row gap-2">
                {PRICE_AGE_OPTIONS.map((days) => {
                  const active = settings.maxPriceAgeDays === days;
                  return (
                    <Pressable
                      key={days}
                      onPress={() => updateSettings('maxPriceAgeDays', days)}
                      className={`flex-1 py-2 rounded-xs border items-center ${
                        active
                          ? 'bg-sage-200 border-sage-100'
                          : 'bg-carbon-950 border-carbon-700'
                      }`}
                    >
                      <Text
                        className={`font-mono-bold text-xs ${
                          active ? 'text-carbon-950' : 'text-sage-300'
                        }`}
                      >
                        {days} DIAS
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text className="font-sans text-[11px] text-sage-500 mt-2">
                Preços acima dessa janela recebem aviso de desatualização na cesta.
              </Text>
            </View>
          </CyberPanel>

          {/* 03 // LGPD Privacy & Notifications */}
          <CyberPanel
            variant="carbon"
            tag="03 // Privacidade LGPD & Scanner"
            code="SEC.053"
            className="mb-5"
          >
            <View className="flex-row items-center gap-2 mb-1">
              <Lock size={15} color={PALETTE.telemetry.ok} />
              <Text className="font-sans-semibold text-sm text-sage-100">
                Coleta de Notas & Alertas
              </Text>
            </View>

            <View className="flex-row items-start gap-2 py-3.5 border-b border-carbon-700/70">
              <Text className="font-mono text-[10px] text-signal-500 tracking-[1px] mt-0.5">01</Text>
              <View className="flex-1">
                <Text className="font-sans-semibold text-sm text-sage-100">CPF nunca é lido nem salvo (LGPD)</Text>
                <Text className="font-sans text-xs text-sage-400 mt-1 leading-relaxed">
                  Da nota guardamos só mercado, data, itens e preços. Sempre ativo.
                </Text>
              </View>
            </View>

            <CyberSwitch
              code="02"
              label="Alimentar malha colaborativa de Pelotas"
              description="Compartilhar os preços dos cupons lidos (o envio começa quando o backend existir; hoje ficam no aparelho)."
              value={settings.autoSharePrices}
              onValueChange={(val) => updateSettings('autoSharePrices', val)}
            />

            <CyberSwitch
              code="03"
              label="Alertas de queda de preço"
              description="Avisa quando um produto recorrente da sua lista baixar de valor no raio."
              value={settings.priceDropAlerts}
              onValueChange={(val) => updateSettings('priceDropAlerts', val)}
            />

            <CyberSwitch
              code="04"
              label="Lembrete de escanear a nota"
              description="Depois da compra, lembrar de ler o QR Code da NFC-e (ativa com o leitor)."
              value={settings.receiptReminder}
              onValueChange={(val) => updateSettings('receiptReminder', val)}
            />

            <View className="-mb-2">
              <CyberSwitch
                code="05"
                label="Feedback tátil na câmera"
                description="Confirmar leitura de QR Code e código de barras EAN com vibração."
                value={settings.hapticFeedback}
                onValueChange={(val) => updateSettings('hapticFeedback', val)}
              />
            </View>
          </CyberPanel>

          {/* 04 // Visual Theme System */}
          <CyberPanel
            variant="carbon"
            tag="04 // Sistema Visual & Tema"
            code="UI.THM"
            className="mb-6"
          >
            <View className="flex-row items-center gap-2 mb-3">
              <Palette size={15} color={PALETTE.signal[500]} />
              <Text className="font-sans-semibold text-sm text-sage-100">
                Paleta de Interface
              </Text>
            </View>

            <View className="gap-2.5">
              {THEME_PRESETS.map((preset) => {
                // O tema é escolhido no build (src/theme/palettes.js), não em tempo real.
                const isSelected = isActiveTheme(preset.id);
                return (
                  <View
                    key={preset.id}
                    className={`p-3.5 rounded-xs border ${
                      isSelected
                        ? 'bg-carbon-950 border-signal-500'
                        : 'bg-carbon-950/60 border-carbon-700 opacity-65'
                    }`}
                  >
                    <View className="flex-row items-center justify-between mb-1.5">
                      <View className="flex-row items-center gap-2">
                        <Text className="font-mono-bold text-[10px] text-signal-500">
                          {preset.code}
                        </Text>
                        <Text className="font-sans-semibold text-xs text-sage-100">
                          {preset.name}
                        </Text>
                      </View>

                      <View className="flex-row items-center gap-1.5">
                        {preset.swatches.map((hex) => (
                          <View
                            key={hex}
                            className="w-3.5 h-3.5 rounded-[2px] border border-carbon-600"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </View>
                    </View>

                    <View className="flex-row items-center justify-between mt-1">
                      <Text className="font-sans text-xs text-sage-400 flex-1 pr-2">
                        {preset.description}
                      </Text>
                      <View
                        className={`px-2 py-0.5 rounded-[2px] ${
                          isSelected ? 'bg-signal-500' : 'bg-carbon-800'
                        }`}
                      >
                        <Text
                          className={`font-mono-bold text-[9px] ${
                            isSelected ? 'text-carbon-950' : 'text-sage-400'
                          }`}
                        >
                          {isSelected ? 'ATIVO' : 'ARQUIVO'}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
            <Text className="font-sans text-[11px] text-sage-500 mt-3">
              Tema definido no build: troque ACTIVE_THEME em src/theme/palettes.js.
            </Text>
          </CyberPanel>

          {/* Factory Reset */}
          <CyberButton
            variant="outline"
            label="Restaurar Padrões de Fábrica"
            sublabel="Voltar raio para 5 km e reativar proteções padrão"
            rightCode="RST"
            icon={<RotateCcw size={16} color={PALETTE.sage[200]} />}
            onPress={handleReset}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
