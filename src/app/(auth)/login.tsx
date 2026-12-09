import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock, Mail, MapPin, ShieldCheck, Terminal, User } from 'lucide-react-native';
import {
  CyberButton,
  CyberInput,
  CyberPanel,
  SectionHeader,
  TelemetryStrip,
} from '@/components/ui';
import { useAppSession } from '@/context/AppSessionContext';
import { useShopping } from '@/context/ShoppingContext';
import { STORES } from '@/domain/stores';
import { PASSWORD_MIN } from '@/features/auth/validation';
import { PALETTE, PELOTAS_SECTORS, PelotasSectorId } from '@/theme/tokens';

type AuthMode = 'signin' | 'signup';

export default function LoginScreen() {
  const { signIn, signUp, signInDemo } = useAppSession();
  const priceCount = useShopping().priceIndex.validCount;

  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sector, setSector] = useState<PelotasSectorId>('centro');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res =
        mode === 'signin'
          ? await signIn(email, password)
          : await signUp({ name, email, password, sector });

      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-carbon-900">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center px-5 py-6"
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full max-w-[460px] self-center">
            {/* Cabeçalho */}
            <SectionHeader
              overline="Rede de Cotação Urbana"
              rightMeta="SETOR 053 // RS"
              title="Radar 053"
              subtitle="Lista & Inteligência de Preços NFC‑e"
              showLogo
            />

            {/* Painel de telemetria */}
            <View className="mb-6">
              <TelemetryStrip
                brandTitle="Malha Pelotas"
                brandSubtitle="Sincronização SEFAZ-RS"
                systemCode="NÓ REGIONAL // PEL"
                cells={[
                  { value: String(STORES.length), label: 'Mercados' },
                  { value: '05.0', unit: 'km', label: 'Raio Padrão' },
                  { value: priceCount.toLocaleString('pt-BR'), label: 'Preços Base' },
                ]}
              />
            </View>

            {/* Phase-bar style dual mode switcher */}
            <View className="flex-row gap-2.5 mb-4">
              <Pressable
                onPress={() => {
                  setMode('signin');
                  setErrorMsg(null);
                }}
                className="flex-1"
              >
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text
                    className={`font-mono-bold text-[11px] uppercase tracking-[1.2px] ${
                      mode === 'signin' ? 'text-signal-500' : 'text-sage-500'
                    }`}
                  >
                    01 // Entrar
                  </Text>
                  {mode === 'signin' && (
                    <View className="w-1.5 h-1.5 rounded-full bg-signal-500" />
                  )}
                </View>
                <View
                  className={`h-1.5 w-full ${
                    mode === 'signin' ? 'bg-signal-500' : 'bg-carbon-700'
                  }`}
                />
              </Pressable>

              <Pressable
                onPress={() => {
                  setMode('signup');
                  setErrorMsg(null);
                }}
                className="flex-1"
              >
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text
                    className={`font-mono-bold text-[11px] uppercase tracking-[1.2px] ${
                      mode === 'signup' ? 'text-sage-200' : 'text-sage-500'
                    }`}
                  >
                    02 // Criar Conta
                  </Text>
                  {mode === 'signup' && (
                    <View className="w-1.5 h-1.5 rounded-full bg-sage-200" />
                  )}
                </View>
                <View
                  className={`h-1.5 w-full ${
                    mode === 'signup' ? 'bg-sage-200' : 'bg-carbon-700'
                  }`}
                />
              </Pressable>
            </View>

            {/* Main Credentials Panel */}
            <CyberPanel
              variant="carbon"
              tag={
                mode === 'signin'
                  ? 'Autenticação de Operador'
                  : 'Registro na Malha 053'
              }
              code={mode === 'signin' ? 'AUTH.01' : 'AUTH.02'}
              showStripes
              className="mb-4"
            >
              {mode === 'signup' && (
                <CyberInput
                  label="Nome ou Codinome"
                  fieldCode="USR // 00"
                  placeholder="Ex: Lucas"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  icon={<User size={16} color={PALETTE.sage[400]} />}
                />
              )}

              <CyberInput
                label="E-mail de Acesso"
                fieldCode="ID // 01"
                placeholder="operador@pelotas.rs"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                icon={<Mail size={16} color={PALETTE.sage[400]} />}
              />

              <CyberInput
                label="Chave de Segurança"
                fieldCode="KEY // 02"
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                isPassword
                hint={`Mínimo de ${PASSWORD_MIN} caracteres. Modo local: a senha ainda não é verificada.`}
                icon={<Lock size={16} color={PALETTE.sage[400]} />}
              />

              {mode === 'signup' && (
                <View className="mb-4">
                  <View className="flex-row items-center justify-between mb-2">
                    <View className="flex-row items-center gap-1.5">
                      <MapPin size={13} color={PALETTE.signal[500]} />
                      <Text className="font-mono-medium text-[11px] uppercase tracking-[1.5px] text-sage-300">
                        Bairro Base em Pelotas
                      </Text>
                    </View>
                    <Text className="font-mono text-[10px] text-sage-500">
                      GEO // RS
                    </Text>
                  </View>

                  <View className="flex-row flex-wrap gap-2">
                    {PELOTAS_SECTORS.map((item) => {
                      const active = sector === item.id;
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => setSector(item.id)}
                          className={`px-3 py-2 rounded-xs border ${
                            active
                              ? 'bg-signal-500 border-signal-400'
                              : 'bg-carbon-950 border-carbon-700'
                          }`}
                        >
                          <Text
                            className={`font-mono-medium text-[11px] ${
                              active ? 'text-carbon-950' : 'text-sage-300'
                            }`}
                          >
                            {item.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {errorMsg && (
                <View className="bg-signal-950 border border-telemetry-alert/70 rounded-xs px-3 py-2.5 mb-4">
                  <Text className="font-mono text-xs text-telemetry-alert">
                    [ERRO] {errorMsg}
                  </Text>
                </View>
              )}

              <CyberButton
                label={
                  mode === 'signin' ? 'Iniciar Sessão' : 'Registrar Operador'
                }
                sublabel={
                  mode === 'signin'
                    ? 'Conectar à base de preços de Pelotas'
                    : 'Criar perfil local com raio de 5 km ativo'
                }
                rightCode="→ 053"
                loading={loading}
                onPress={handleSubmit}
              />
            </CyberPanel>

            {/* Quick Dev / Local Bypass Card */}
            <CyberPanel
              variant="recessed"
              tag="Acesso Rápido Local"
              code="DEV.BYPASS"
            >
              <Text className="font-sans text-xs text-sage-400 mb-3 leading-relaxed">
                Testando a estrutura inicial? Entre direto com um perfil de
                demonstração pré-carregado para navegar pelo Perfil e
                Configurações.
              </Text>
              <CyberButton
                variant="sage"
                label="Entrar em Modo Demo"
                sublabel="Operador Alfa • Centro, Pelotas/RS"
                rightCode="FAST"
                icon={<Terminal size={17} color={PALETTE.carbon[950]} />}
                onPress={signInDemo}
              />
            </CyberPanel>

            {/* Footer LGPD / Architecture Status */}
            <View className="flex-row items-center justify-center gap-2 mt-5 opacity-80">
              <ShieldCheck size={14} color={PALETTE.sage[400]} />
              <Text className="font-mono text-[10px] text-sage-400 tracking-[1px]">
                LGPD READY // CPF DESCARTADO NA LEITURA DA NFC-E
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
