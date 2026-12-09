import React, { useRef, useState } from 'react';
import { View, Text, Platform, Vibration } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Camera, KeyRound } from 'lucide-react-native';
import { CyberButton, SectionHeader } from '@/components/ui';
import { ScreenTopBar } from '@/components/ScreenTopBar';
import { useAppSession } from '@/context/AppSessionContext';
import { PALETTE } from '@/theme/tokens';

export default function ScanScreen() {
  const router = useRouter();
  const { settings } = useAppSession();
  const [permission, requestPermission] = useCameraPermissions();
  const [hint, setHint] = useState<string | null>(null);
  const handled = useRef(false);

  function onScanned(result: BarcodeScanningResult) {
    if (handled.current) return;
    const data = result.data?.trim() ?? '';
    // Só aceita QR que pareça NFC-e (link com p= ou a própria chave).
    if (!/[?&]p=|^\d{44}/i.test(data)) {
      setHint('Esse QR não parece de cupom fiscal (NFC-e). Tente o QR impresso no rodapé do cupom.');
      return;
    }
    handled.current = true;
    if (settings.hapticFeedback && Platform.OS !== 'web') Vibration.vibrate(60);
    router.replace({ pathname: '/nfce/review', params: { code: data } });
  }

  return (
    <SafeAreaView className="flex-1 bg-carbon-900">
      <View className="flex-1 px-5 pt-4 w-full max-w-[520px] self-center">
        <ScreenTopBar label="Notas" meta="SCAN // QR" fallback="/(tabs)/receipts" />
        <SectionHeader overline="Leitor NFC-e" rightMeta="SEFAZ-RS" title="Escanear cupom" subtitle="Enquadre o QR Code do rodapé do cupom" />

        {!permission ? (
          <View className="flex-1" />
        ) : !permission.granted ? (
          <View className="flex-1 justify-center gap-3">
            <Text className="font-sans text-sm text-sage-300 leading-relaxed">
              Precisamos da câmera só para ler o QR Code do cupom. Nenhuma foto é guardada.
            </Text>
            {permission.canAskAgain !== false ? (
              <CyberButton
                label="Permitir câmera"
                rightCode="CAM"
                icon={<Camera size={16} color={PALETTE.carbon[950]} />}
                onPress={requestPermission}
              />
            ) : (
              <Text className="font-mono text-xs text-telemetry-alert">
                Permissão negada. Libere a câmera nas configurações do aparelho ou digite a chave.
              </Text>
            )}
            <CyberButton
              variant="outline"
              label="Digitar a chave"
              rightCode="KEY"
              icon={<KeyRound size={16} color={PALETTE.sage[200]} />}
              onPress={() => router.replace('/(tabs)/receipts')}
            />
          </View>
        ) : (
          <View className="flex-1 pb-6">
            <View className="flex-1 rounded-sm overflow-hidden border-2 border-signal-500 bg-carbon-950">
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={onScanned}
              />
              {/* Moldura de mira */}
              <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
                <View className="w-56 h-56 border-2 border-sage-100/80 rounded-sm" />
              </View>
            </View>
            <Text className={`font-mono text-[11px] mt-3 ${hint ? 'text-telemetry-warn' : 'text-sage-400'}`}>
              {hint ?? 'A leitura é automática. Boa luz ajuda; evite reflexo no papel.'}
            </Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
