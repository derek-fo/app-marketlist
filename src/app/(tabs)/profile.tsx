import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AtSign,
  Award,
  Check,
  Edit3,
  LogOut,
  Mail,
  MapPin,
  Receipt,
  Shield,
  User,
  X,
} from 'lucide-react-native';
import {
  CyberButton,
  CyberInput,
  CyberPanel,
  SectionHeader,
} from '@/components/ui';
import { useAppSession } from '@/context/AppSessionContext';
import { useShopping } from '@/context/ShoppingContext';
import { useNfce } from '@/context/NfceContext';
import { trackedGenericCount } from '@/domain/lists';
import { PALETTE, PELOTAS_SECTORS, PelotasSectorId } from '@/theme/tokens';

export default function ProfileScreen() {
  const { user, settings, updateProfile, signOut } = useAppSession();
  const { lists } = useShopping();
  const trackedProducts = trackedGenericCount(lists);
  const { stats } = useNfce();
  const [profileError, setProfileError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(user?.name ?? '');
  const [draftHandle, setDraftHandle] = useState(user?.handle ?? '');
  const [draftSector, setDraftSector] = useState<PelotasSectorId>(
    user?.sector ?? 'centro'
  );
  const [savedNotice, setSavedNotice] = useState(false);

  function handleToggleEdit() {
    if (!isEditing && user) {
      setDraftName(user.name);
      setDraftHandle(user.handle);
      setDraftSector(user.sector);
    }
    setIsEditing((prev) => !prev);
  }

  if (!user) return null;

  const currentSector =
    PELOTAS_SECTORS.find((s) => s.id === user.sector) ?? PELOTAS_SECTORS[0];

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  async function handleSaveProfile() {
    const rawHandle = draftHandle.trim().toLowerCase();
    const cleanHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;

    const res = await updateProfile({
      name: draftName,
      handle: cleanHandle,
      sector: draftSector,
    });
    if (!res.ok) {
      setProfileError(res.error ?? 'Não foi possível salvar.');
      return;
    }
    setProfileError(null);

    setIsEditing(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  }

  return (
    <SafeAreaView className="flex-1 bg-carbon-900" edges={['top']}>
      <ScrollView contentContainerClassName="px-5 pt-4 pb-12">
        <View className="w-full max-w-[520px] self-center">
          <SectionHeader
            overline="Identificação do Operador"
            rightMeta={user.id}
            title="Perfil"
            subtitle="Credenciais, região base e telemetria pessoal"
            showLogo
          />

          {savedNotice && (
            <View className="bg-sage-900 border border-telemetry-ok/60 rounded-xs px-3.5 py-2.5 mb-4 flex-row items-center gap-2">
              <Check size={15} color={PALETTE.telemetry.ok} />
              <Text className="font-mono text-xs text-telemetry-ok">
                [OK] DADOS DO OPERADOR ATUALIZADOS NA SESSÃO
              </Text>
            </View>
          )}

          {/* Operator Badge Card */}
          <CyberPanel
            variant="carbon"
            tag="Credencial Ativa"
            code={`MEMBRO // ${user.joinedAt}`}
            showStripes
            className="mb-5"
          >
            <View className="flex-row items-start justify-between mb-4">
              <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                {/* Industrial Chamfered Avatar Block */}
                <View className="w-14 h-14 bg-signal-500 border border-signal-400 rounded-xs items-center justify-center">
                  <Text className="font-display text-xl text-carbon-950">
                    {initials || 'OP'}
                  </Text>
                  <View className="absolute bottom-0.5 right-1">
                    <Text className="font-mono-bold text-[8px] text-carbon-950/80">
                      053
                    </Text>
                  </View>
                </View>

                <View className="flex-1">
                  <Text className="font-display text-xl text-sage-100 leading-tight">
                    {user.name}
                  </Text>
                  <Text className="font-mono text-xs text-signal-400 mt-0.5">
                    {user.handle}
                  </Text>
                  <View className="flex-row items-center gap-1.5 mt-1.5">
                    <Mail size={12} color={PALETTE.sage[400]} />
                    <Text className="font-mono text-[11px] text-sage-400">
                      {user.email}
                    </Text>
                  </View>
                </View>
              </View>

              <Pressable
                onPress={handleToggleEdit}
                className={`px-3 py-2 rounded-xs border flex-row items-center gap-1.5 ${
                  isEditing
                    ? 'bg-carbon-950 border-carbon-600'
                    : 'bg-carbon-950 border-signal-500/70'
                }`}
              >
                {isEditing ? (
                  <>
                    <X size={13} color={PALETTE.sage[300]} />
                    <Text className="font-mono-bold text-[10px] text-sage-300 uppercase">
                      Fechar
                    </Text>
                  </>
                ) : (
                  <>
                    <Edit3 size={13} color={PALETTE.signal[500]} />
                    <Text className="font-mono-bold text-[10px] text-signal-500 uppercase">
                      Editar
                    </Text>
                  </>
                )}
              </Pressable>
            </View>

            {/* Location & Active Radius Strip */}
            <View className="bg-carbon-950 border border-carbon-700 rounded-xs p-3 flex-row items-center justify-between">
              <View className="flex-row items-center gap-2.5">
                <MapPin size={16} color={PALETTE.signal[500]} />
                <View>
                  <Text className="font-mono text-[10px] text-sage-400 uppercase">
                    Base em Pelotas/RS
                  </Text>
                  <Text className="font-sans-semibold text-xs text-sage-100">
                    {currentSector.label} ({currentSector.code})
                  </Text>
                </View>
              </View>
              <View className="items-end">
                <Text className="font-mono text-[10px] text-sage-400 uppercase">
                  Raio Vinculado
                </Text>
                <Text className="font-mono-bold text-xs text-signal-500">
                  {settings.searchRadiusKm}.0 KM
                </Text>
              </View>
            </View>

            {/* Inline Edit Form */}
            {isEditing && (
              <View className="mt-4 pt-4 border-t border-carbon-700">
                <Text className="font-mono-bold text-[11px] uppercase tracking-[1.4px] text-signal-500 mb-3">
                  Editar Dados do Perfil
                </Text>

                <CyberInput
                  label="Nome de Exibição"
                  fieldCode="EDT // 01"
                  value={draftName}
                  onChangeText={setDraftName}
                  icon={<User size={15} color={PALETTE.sage[400]} />}
                />

                <CyberInput
                  label="Identificador (@handle)"
                  fieldCode="EDT // 02"
                  value={draftHandle}
                  onChangeText={setDraftHandle}
                  autoCapitalize="none"
                  icon={<AtSign size={15} color={PALETTE.sage[400]} />}
                />

                <View className="mb-4">
                  <Text className="font-mono-medium text-[11px] uppercase tracking-[1.5px] text-sage-300 mb-2">
                    Bairro Base (Pelotas)
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {PELOTAS_SECTORS.map((sec) => {
                      const selected = draftSector === sec.id;
                      return (
                        <Pressable
                          key={sec.id}
                          onPress={() => setDraftSector(sec.id)}
                          className={`px-3 py-2 rounded-xs border ${
                            selected
                              ? 'bg-signal-500 border-signal-400'
                              : 'bg-carbon-950 border-carbon-700'
                          }`}
                        >
                          <Text
                            className={`font-mono-medium text-[11px] ${
                              selected ? 'text-carbon-950' : 'text-sage-300'
                            }`}
                          >
                            {sec.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {profileError && (
                  <Text className="font-mono text-[11px] text-telemetry-alert mb-3">! {profileError}</Text>
                )}
                <CyberButton
                  label="Salvar Alterações"
                  rightCode="SAVE"
                  onPress={handleSaveProfile}
                />
              </View>
            )}
          </CyberPanel>

          {/* Dual High-Contrast Telemetry Cards (34 Sage / 95 Orange reference tribute) */}
          <Text className="font-mono-bold text-[11px] uppercase tracking-[1.6px] text-sage-300 mb-3">
            Telemetria de Contribuição
          </Text>

          <View className="flex-row gap-3 mb-3">
            <CyberPanel
              variant="sage"
              showStripes
              code="NFC-E"
              className="flex-1"
            >
              <Text className="font-mono text-[10px] uppercase text-carbon-950/75">
                Notas Lidas
              </Text>
              <Text className="font-display text-4xl text-carbon-950 tracking-tighter my-1">
                {stats.scannedReceipts}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <Receipt size={13} color={PALETTE.carbon[950]} />
                <Text className="font-mono-bold text-[10px] text-carbon-950">
                  SEFAZ-RS
                </Text>
              </View>
            </CyberPanel>

            <CyberPanel
              variant="orange"
              showStripes
              code="EAN"
              className="flex-1"
            >
              <Text className="font-mono text-[10px] uppercase text-carbon-950/75">
                Monitorados
              </Text>
              <Text className="font-display text-4xl text-carbon-950 tracking-tighter my-1">
                {trackedProducts}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <Award size={13} color={PALETTE.carbon[950]} />
                <Text className="font-mono-bold text-[10px] text-carbon-950">
                  NAS LISTAS
                </Text>
              </View>
            </CyberPanel>
          </View>

          {/* Economy & Reputation Module */}
          <CyberPanel
            variant="carbon"
            tag="Desempenho na Malha"
            code="REP.053"
            className="mb-6"
          >
            <View className="flex-row items-center justify-between pb-3.5 mb-3.5 border-b border-carbon-700">
              <View>
                <Text className="font-mono text-[10px] uppercase text-sage-400">
                  Economia Estimada (Mês)
                </Text>
                <Text className="font-display text-2xl text-sage-100 mt-0.5">
                  R$ {stats.monthlySavings.toFixed(2).replace('.', ',')}
                </Text>
              </View>
              <View className="items-end">
                <Text className="font-mono text-[10px] uppercase text-sage-400">
                  Confiabilidade
                </Text>
                <Text className="font-display text-2xl text-signal-500 mt-0.5">
                  {stats.trustScore}%
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-2.5">
              <Shield size={16} color={PALETTE.telemetry.ok} />
              <Text className="font-sans text-xs text-sage-300 flex-1 leading-relaxed">
                Nível <Text className="font-sans-semibold text-sage-100">Colaborador Fundador</Text> — suas leituras de cupom ajudam a calibrar os preços dos mercados de Pelotas.
              </Text>
            </View>
          </CyberPanel>

          {/* Session Sign-Out */}
          <CyberButton
            variant="danger"
            label="Encerrar Sessão"
            sublabel="Sair da conta e retornar ao terminal de login"
            rightCode="EXIT"
            icon={<LogOut size={17} color={PALETTE.telemetry.alert} />}
            onPress={signOut}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
