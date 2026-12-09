import React from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  BellRing,
  X,
  ChevronRight,
  ListChecks,
  QrCode,
  SlidersHorizontal,
  UserSquare2,
} from 'lucide-react-native';
import {
  CyberPanel,
  SectionHeader,
  TelemetryStrip,
} from '@/components/ui';
import { useAppSession } from '@/context/AppSessionContext';
import { useShopping } from '@/context/ShoppingContext';
import { storesInRadius } from '@/domain/compare';
import { useOrigin } from '@/context/LocationContext';
import { CATALOG_SIZE } from '@/domain/prices';
import { allStores } from '@/domain/stores';
import { alertTitle } from '@/domain/alerts';
import { getGeneric } from '@/domain/catalog';
import { formatBRL, refUnitLabel } from '@/domain/units';
import { useNfce } from '@/context/NfceContext';
import { ActiveTripBanner } from '@/components/ActiveTripBanner';
import { OriginBadge } from '@/components/OriginBadge';
import { PALETTE, PELOTAS_SECTORS } from '@/theme/tokens';

const ROADMAP_MODULES_EXTRA = [
  {
    code: 'MOD.04',
    title: 'Inteligência de Preços',
    status: 'OK',
    active: false,
    detail: 'Histórico por item, alertas de queda e sugestão de dividir a compra em 2 mercados.',
  },
  {
    code: 'MOD.05',
    title: 'Modo Mercado',
    status: 'OK',
    active: false,
    detail: 'Compra em andamento: preço de gôndola, orçamento e lista atualizada ao finalizar.',
  },
  {
    code: 'MOD.06',
    title: 'Localização',
    status: 'ATIVO',
    active: true,
    detail: 'GPS opcional com o bairro como reserva; detecta o mercado em que você está.',
  },
];

const ROADMAP_MODULES = [
  {
    code: 'MOD.01',
    title: 'Base, Auth, Perfil & Ajustes',
    status: 'OK',
    active: false,
    detail: 'Design system, sessão local e parâmetros de raio.',
  },
  {
    code: 'MOD.02',
    title: 'Lista de Compras & Comparação',
    status: 'OK',
    active: false,
    detail: 'Cestas com itens genéricos ou de marca, sugestões e ranking de mercados no raio.',
  },
  {
    code: 'MOD.03',
    title: 'Leitor QR NFC-e (SEFAZ-RS)',
    status: 'OK',
    active: false,
    detail: 'Extração de CNPJ, EAN e preços reais nos mercados de Pelotas.',
  },
];

export default function RadarHomeScreen() {
  const { user, settings } = useAppSession();
  const { lists, priceIndex, alerts, dismissAlert } = useShopping();
  const router = useRouter();
  const { stats } = useNfce();
  const origin = useOrigin();
  const stores = allStores();
  const inRadius = storesInRadius(stores, origin.position, settings.searchRadiusKm).length;

  const currentSector =
    PELOTAS_SECTORS.find((s) => s.id === user?.sector) ?? PELOTAS_SECTORS[0];

  const priorityLabel =
    settings.sortPriority === 'total-price'
      ? 'TOTAL'
      : settings.sortPriority === 'balanced'
        ? 'MISTO'
        : 'DIST.';

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-10">
        <View className="w-full max-w-[520px] self-center">
          <SectionHeader
            overline="Visão Unificada do Sistema"
            rightMeta={`${currentSector.code} // PELOTAS`}
            title={`Olá, ${user?.name?.split(' ')[0] ?? 'Operador'}`}
            subtitle={`Setor ativo: ${currentSector.label} • Pelotas/RS`}
            showLogo
          />

          <OriginBadge className="mb-3" />
          <ActiveTripBanner className="mb-4" />

          {/* Faixa de telemetria com os ajustes ativos */}
          <View className="mb-6">
            <TelemetryStrip
              brandTitle={`Setor ${currentSector.label}`}
              brandSubtitle={`Coordenadas ${currentSector.coords}`}
              systemCode={`OPERADOR // ${user?.id ?? 'OP-053'}`}
              cells={[
                {
                  value: `${settings.searchRadiusKm}.0`,
                  unit: 'km',
                  label: 'Raio Ativo',
                },
                {
                  value: `${settings.maxPriceAgeDays}d`,
                  label: 'Validade Máx.',
                },
                {
                  value: priorityLabel,
                  label: 'Prioridade',
                },
              ]}
              footerBigNumber="053"
              footerCaption={`${inRadius} de ${stores.length} mercados dentro do raio • ${stats.scannedReceipts} nota(s) NFC-e lida(s).`}
            />
          </View>

          {/* Alertas de preço (itens das listas, no raio) */}
          {settings.priceDropAlerts && (
            <CyberPanel
              variant="carbon"
              tag="Alertas de preço"
              code={`${alerts.length} ATIVO${alerts.length === 1 ? '' : 'S'}`}
              showStripes
              className="mb-6"
            >
              {alerts.length === 0 ? (
                <View className="flex-row items-center gap-2">
                  <BellRing size={14} color={PALETTE.sage[400]} />
                  <Text className="font-sans text-xs text-sage-400 flex-1">
                    {lists.length
                      ? 'Nenhuma queda relevante nos itens das suas listas agora.'
                      : 'Crie uma lista para receber alertas de queda de preço.'}
                  </Text>
                </View>
              ) : (
                <View className="gap-2">
                  {alerts.map((a) => (
                    <View key={a.id} className="flex-row items-center bg-carbon-950 border border-carbon-700 rounded-xs">
                      <Pressable
                        onPress={() => router.push({ pathname: '/item/[key]', params: { key: a.genericKey } })}
                        className="flex-1 px-3 py-2.5 active:bg-carbon-800"
                      >
                        <View className="flex-row items-center gap-2">
                          <View className={`px-1.5 py-0.5 rounded-[2px] ${a.kind === 'drop' ? 'bg-signal-500' : 'bg-sage-200'}`}>
                            <Text className="font-mono-bold text-[9px] text-carbon-950">
                              {a.kind === 'drop' ? 'QUEDA' : 'OFERTA'} −{Math.round(a.pct)}%
                            </Text>
                          </View>
                          <Text className="font-sans-semibold text-xs text-sage-100 flex-1" numberOfLines={1}>
                            {alertTitle(a)}
                          </Text>
                        </View>
                        <Text className="font-mono text-[10px] text-sage-400 mt-1" numberOfLines={2}>
                          {a.kind === 'drop'
                            ? `${formatBRL(a.reference)} → ${formatBRL(a.price)} no ${a.storeName}`
                            : `${formatBRL(a.price)} no ${a.storeName} (mediana ${formatBRL(a.reference)}${refUnitLabel(getGeneric(a.genericKey)?.refUnit ?? 'un')})`}
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => dismissAlert(a.id)} className="px-3 py-3" hitSlop={6} accessibilityLabel="Dispensar alerta">
                        <X size={14} color={PALETTE.sage[500]} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </CyberPanel>
          )}

          {/* Top Dual Telemetry Cards inspired by 34 (Sage) & 95 (Orange) */}
          <View className="flex-row gap-3 mb-6">
            <CyberPanel
              variant="sage"
              showStripes
              code="FASE.01"
              className="flex-1"
            >
              <Text className="font-mono text-[10px] uppercase tracking-[1px] text-carbon-950/75">
                Cobertura Atual
              </Text>
              <Text className="font-display text-4xl text-carbon-950 tracking-tighter my-1">
                {inRadius}
              </Text>
              <Text className="font-sans-semibold text-xs text-carbon-950">
                Mercados no Raio
              </Text>
            </CyberPanel>

            <CyberPanel
              variant="orange"
              showStripes
              code="CESTA"
              className="flex-1"
            >
              <Text className="font-mono text-[10px] uppercase tracking-[1px] text-carbon-950/75">
                Base Demo
              </Text>
              <Text className="font-display text-4xl text-carbon-950 tracking-tighter my-1">
                {CATALOG_SIZE.generics}
              </Text>
              <Text className="font-sans-semibold text-xs text-carbon-950">
                Itens • {priceIndex.validCount} preços
              </Text>
            </CyberPanel>
          </View>

          {/* Quick Navigation Shortcuts to Profile & Settings */}
          <View className="mb-6">
            <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-3">
              Módulos da Base Instalados
            </Text>

            <View className="gap-2.5">
              <Pressable
                onPress={() => router.push('/(tabs)/lists')}
                className="bg-carbon-850 border border-signal-500/60 rounded-xs p-4 flex-row items-center justify-between active:bg-carbon-800"
              >
                <View className="flex-row items-center gap-3.5 flex-1">
                  <View className="w-10 h-10 bg-signal-500 rounded-xs items-center justify-center">
                    <ListChecks size={20} color={PALETTE.carbon[950]} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-display text-sm text-sage-100 uppercase tracking-[0.8px]">
                      Listas & Comparação
                    </Text>
                    <Text className="font-mono text-[11px] text-sage-400 mt-0.5">
                      {lists.length} {lists.length === 1 ? 'lista' : 'listas'} • {inRadius} mercados no raio
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color={PALETTE.signal[500]} />
              </Pressable>

              <Pressable
                onPress={() => router.push('/(tabs)/profile')}
                className="bg-carbon-850 border border-carbon-700 rounded-xs p-4 flex-row items-center justify-between active:bg-carbon-800"
              >
                <View className="flex-row items-center gap-3.5 flex-1">
                  <View className="w-10 h-10 bg-sage-200 rounded-xs items-center justify-center">
                    <UserSquare2 size={20} color={PALETTE.carbon[950]} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-display text-sm text-sage-100 uppercase tracking-[0.8px]">
                      Perfil do Operador
                    </Text>
                    <Text className="font-mono text-[11px] text-sage-400 mt-0.5">
                      {user?.handle} • Bairro {currentSector.label}
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color={PALETTE.signal[500]} />
              </Pressable>

              <Pressable
                onPress={() => router.push('/(tabs)/settings')}
                className="bg-carbon-850 border border-carbon-700 rounded-xs p-4 flex-row items-center justify-between active:bg-carbon-800"
              >
                <View className="flex-row items-center gap-3.5 flex-1">
                  <View className="w-10 h-10 bg-signal-500 rounded-xs items-center justify-center">
                    <SlidersHorizontal size={20} color={PALETTE.carbon[950]} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-display text-sm text-sage-100 uppercase tracking-[0.8px]">
                      Configurações & Raio
                    </Text>
                    <Text className="font-mono text-[11px] text-sage-400 mt-0.5">
                      Busca em {settings.searchRadiusKm} km • LGPD{' '}
                      {settings.stripCpfOnScan ? 'Ativo' : 'Off'}
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color={PALETTE.signal[500]} />
              </Pressable>
            </View>
          </View>

          {/* Roadmap dos módulos */}
          <CyberPanel
            variant="carbon"
            tag="Cronograma de Implantação"
            code="EXP.PLAN"
            showStripes
          >
            {/* Phase 1 / Phase 2 visual header bar */}
            <View className="flex-row gap-2 mb-4">
              <View className="flex-1">
                <Text className="font-mono-bold text-[10px] text-signal-500 uppercase mb-1">
                  Fase 1: Fundação UI
                </Text>
                <View className="h-1.5 bg-signal-500 w-full" />
              </View>
              <View className="flex-1">
                <Text className="font-mono-bold text-[10px] text-sage-300 uppercase mb-1">
                  Fase 2: Listas & NFC-e
                </Text>
                <View className="h-1.5 bg-sage-200/40 w-full">
                  <View className="h-full w-1/2 bg-signal-500" />
                </View>
              </View>
            </View>

            <View className="gap-3">
              {[...ROADMAP_MODULES, ...ROADMAP_MODULES_EXTRA].map((item) => (
                <View
                  key={item.code}
                  className={`p-3 rounded-xs border ${
                    item.active
                      ? 'bg-signal-950 border-signal-500/60'
                      : 'bg-carbon-950 border-carbon-700'
                  }`}
                >
                  <View className="flex-row items-center justify-between mb-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="font-mono-bold text-[10px] text-signal-500">
                        {item.code}
                      </Text>
                      <Text className="font-sans-semibold text-xs text-sage-100">
                        {item.title}
                      </Text>
                    </View>
                    <View
                      className={`px-2 py-0.5 rounded-[2px] ${
                        item.active ? 'bg-signal-500' : 'bg-carbon-800'
                      }`}
                    >
                      <Text
                        className={`font-mono-bold text-[9px] tracking-[1px] ${
                          item.active ? 'text-carbon-950' : 'text-sage-400'
                        }`}
                      >
                        {item.status}
                      </Text>
                    </View>
                  </View>
                  <Text className="font-sans text-xs text-sage-400 leading-relaxed">
                    {item.detail}
                  </Text>
                </View>
              ))}
            </View>

            {/* Preview slots for upcoming List & Scanner features */}
            <View className="flex-row gap-2.5 mt-4 pt-3.5 border-t border-carbon-700">
              <Pressable
                onPress={() => router.push('/(tabs)/lists')}
                className="flex-1 flex-row items-center gap-2 bg-signal-950 border border-signal-500/60 px-3 py-2.5 rounded-xs active:bg-signal-900"
              >
                <ListChecks size={15} color={PALETTE.signal[500]} />
                <Text className="font-mono-bold text-[10px] text-signal-400">
                  ABRIR LISTAS
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/nfce/scan')}
                className="flex-1 flex-row items-center gap-2 bg-signal-950 border border-signal-500/60 px-3 py-2.5 rounded-xs active:bg-signal-900"
              >
                <QrCode size={15} color={PALETTE.signal[500]} />
                <Text className="font-mono-bold text-[10px] text-signal-400">
                  LER NFC-E
                </Text>
              </Pressable>
            </View>
          </CyberPanel>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
