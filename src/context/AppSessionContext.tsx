import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ACTIVE_THEME, SearchRadiusKm, ThemePresetId } from '@/theme/tokens';
import type { SortPriority } from '@/domain/compare';
import type { OriginMode } from '@/domain/geo';
import {
  AuthError,
  localAuthService,
  type AuthService,
  type ProfilePatch,
  type SignUpInput,
  type UserProfile,
} from '@/features/auth/auth-service';

export type { SortPriority } from '@/domain/compare';
export type { UserProfile } from '@/features/auth/auth-service';

export interface AppSettings {
  searchRadiusKm: SearchRadiusKm;
  /** De onde medir distâncias: bairro do perfil (padrão) ou GPS. */
  originMode: OriginMode;
  sortPriority: SortPriority;
  maxPriceAgeDays: 3 | 7 | 14;
  /** Comparar só mercados abertos agora. */
  onlyOpenStores: boolean;
  stripCpfOnScan: boolean;
  autoSharePrices: boolean;
  priceDropAlerts: boolean;
  /** Lembrete para escanear a nota depois da compra (ativa com o MOD.03). */
  receiptReminder: boolean;
  hapticFeedback: boolean;
  themePreset: ThemePresetId;
}

type Result = { ok: boolean; error?: string };

interface AppSessionContextValue {
  isHydrated: boolean;
  user: UserProfile | null;
  settings: AppSettings;
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (params: SignUpInput) => Promise<Result>;
  signInDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<Result>;
  updateSettings: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => Promise<void>;
  resetSettings: () => Promise<void>;
}

const STORAGE_SETTINGS_KEY = '@radar053:settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  searchRadiusKm: 5,
  originMode: 'sector',
  sortPriority: 'total-price',
  maxPriceAgeDays: 7,
  onlyOpenStores: false,
  stripCpfOnScan: true,
  autoSharePrices: true,
  priceDropAlerts: true,
  receiptReminder: true,
  hapticFeedback: true,
  themePreset: ACTIVE_THEME,
};

const AppSessionContext = createContext<AppSessionContextValue | null>(null);

const toResult = (err: unknown): Result => ({
  ok: false,
  error: err instanceof AuthError ? err.message : 'Falha inesperada. Tente novamente.',
});

export function AppSessionProvider({
  children,
  service = localAuthService,
}: {
  children: React.ReactNode;
  service?: AuthService;
}) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      try {
        const [session, rawSettings] = await Promise.all([
          service.getSession(),
          AsyncStorage.getItem(STORAGE_SETTINGS_KEY),
        ]);
        if (!mounted) return;
        if (session) setUser(session);
        if (rawSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) });
      } catch {
        // Fallback to defaults if storage fails
      } finally {
        if (mounted) setIsHydrated(true);
      }
    }

    hydrate();
    return () => {
      mounted = false;
    };
  }, [service]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        setUser(await service.signIn({ email, password }));
        return { ok: true };
      } catch (err) {
        return toResult(err);
      }
    },
    [service]
  );

  const signUp = useCallback(
    async (params: SignUpInput) => {
      try {
        setUser(await service.signUp(params));
        return { ok: true };
      } catch (err) {
        return toResult(err);
      }
    },
    [service]
  );

  const signInDemo = useCallback(async () => {
    setUser(await service.signInDemo());
  }, [service]);

  const signOut = useCallback(async () => {
    await service.signOut();
    setUser(null);
  }, [service]);

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      try {
        setUser(await service.updateProfile(patch));
        return { ok: true };
      } catch (err) {
        return toResult(err);
      }
    },
    [service]
  );

  const updateSettings = useCallback(
    async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        AsyncStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    []
  );

  const resetSettings = useCallback(async () => {
    setSettings(DEFAULT_SETTINGS);
    try {
      await AsyncStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));
    } catch {
      // Ignore storage error
    }
  }, []);

  const value = useMemo<AppSessionContextValue>(
    () => ({
      isHydrated,
      user,
      settings,
      signIn,
      signUp,
      signInDemo,
      signOut,
      updateProfile,
      updateSettings,
      resetSettings,
    }),
    [isHydrated, user, settings, signIn, signUp, signInDemo, signOut, updateProfile, updateSettings, resetSettings]
  );

  return <AppSessionContext.Provider value={value}>{children}</AppSessionContext.Provider>;
}

export function useAppSession() {
  const ctx = useContext(AppSessionContext);
  if (!ctx) {
    throw new Error('useAppSession must be used inside AppSessionProvider');
  }
  return ctx;
}
