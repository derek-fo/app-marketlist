import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { useAppSession } from './AppSessionContext';
import { GPS_MAX_AGE_MIN, resolveOrigin, type GpsFix, type Origin } from '@/domain/geo';

export type GpsStatus = 'off' | 'locating' | 'ok' | 'denied' | 'unavailable' | 'error';

interface LocationContextValue {
  origin: Origin;
  status: GpsStatus;
  fix?: GpsFix;
  /** Liga o GPS: pede permissão (só aqui) e busca a posição. */
  enableGps: () => Promise<boolean>;
  disableGps: () => void;
  refresh: () => Promise<void>;
}

const LocationContext = createContext<LocationContextValue | null>(null);
const FIX_TIMEOUT_MS = 15_000;

const STATUS_ERROR: Partial<Record<GpsStatus, string>> = {
  denied: 'permissão de localização negada',
  unavailable: 'localização desligada no aparelho',
  error: 'não foi possível obter a posição',
};

/**
 * Posição do usuário. Fica só na memória (nunca vai para o AsyncStorage) e só
 * é buscada com o modo GPS ligado nas configurações.
 */
export function LocationProvider({ children }: { children: React.ReactNode }) {
  const { user, settings, updateSettings } = useAppSession();
  const gpsOn = settings.originMode === 'gps';
  const [fix, setFix] = useState<GpsFix | undefined>();
  const [status, setStatus] = useState<GpsStatus>('off');
  // Fix venceu (idade > GPS_MAX_AGE_MIN): marcado por timer, não por Date.now no render.
  const [expired, setExpired] = useState(false);
  const busy = useRef(false);

  const locate = useCallback(async (ask: boolean): Promise<boolean> => {
    if (busy.current) return false;
    busy.current = true;
    setStatus('locating');
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted && ask && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setStatus('denied');
        return false;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setStatus('unavailable');
        return false;
      }
      const pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), FIX_TIMEOUT_MS)),
      ]);
      setFix({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: pos.coords.accuracy, at: pos.timestamp || Date.now() });
      setExpired(false);
      setStatus('ok');
      return true;
    } catch {
      setStatus('error');
      return false;
    } finally {
      busy.current = false;
    }
  }, []);

  // Modo GPS já ligado: busca ao abrir, sem pedir permissão de novo.
  useEffect(() => {
    if (!gpsOn || !user) return;
    const t = setTimeout(() => void locate(false), 0);
    return () => clearTimeout(t);
  }, [gpsOn, user, locate]);

  // Ao voltar para o app com a posição vencida, atualiza.
  useEffect(() => {
    if (!gpsOn) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && expired) void locate(false);
    });
    return () => sub.remove();
  }, [gpsOn, expired, locate]);

  // Agenda o vencimento do fix.
  useEffect(() => {
    if (!fix) return;
    const t = setTimeout(() => setExpired(true), GPS_MAX_AGE_MIN * 60_000);
    return () => clearTimeout(t);
  }, [fix]);

  const enableGps = useCallback(async () => {
    await updateSettings('originMode', 'gps');
    return locate(true);
  }, [updateSettings, locate]);

  const disableGps = useCallback(() => {
    void updateSettings('originMode', 'sector');
    setFix(undefined);
    setStatus('off');
  }, [updateSettings]);

  const origin = useMemo(() => {
    const effectiveFix = expired ? undefined : fix;
    let error: string | undefined;
    if (gpsOn && !effectiveFix) {
      error =
        status === 'locating'
          ? 'buscando posição…'
          : (STATUS_ERROR[status] ?? (expired ? `posição com mais de ${GPS_MAX_AGE_MIN} min` : undefined));
    }
    // `now` = momento do fix: a validade por tempo é tratada pelo timer acima.
    return resolveOrigin(settings.originMode, user?.sector, effectiveFix, effectiveFix?.at ?? 0, error);
  }, [settings.originMode, user?.sector, fix, expired, gpsOn, status]);

  const value = useMemo<LocationContextValue>(
    () => ({
      origin,
      status: gpsOn ? status : 'off',
      fix: gpsOn ? fix : undefined,
      enableGps,
      disableGps,
      refresh: async () => {
        await locate(true);
      },
    }),
    [origin, gpsOn, status, fix, enableGps, disableGps, locate]
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocation must be used inside LocationProvider');
  return ctx;
}

/** Origem das distâncias (GPS válido ou centro do bairro). */
export function useOrigin(): Origin {
  return useLocation().origin;
}
