import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PelotasSectorId } from '@/theme/tokens';
import { normalizeEmail, slugify, validateEmail, validateHandle, validateName, validatePassword } from './validation';

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  email: string;
  sector: PelotasSectorId;
  joinedAt: string;
}

export type SignInInput = { email: string; password: string };
export type SignUpInput = SignInInput & { name: string; sector: PelotasSectorId };
export type ProfilePatch = Partial<Pick<UserProfile, 'name' | 'handle' | 'sector'>>;

/**
 * Contrato do serviço de autenticação.
 * Hoje só existe a implementação local (abaixo). Para ligar o Supabase, crie
 * outra implementação desta interface e passe-a para o <AppSessionProvider service={...}>.
 */
export interface AuthService {
  getSession(): Promise<UserProfile | null>;
  signIn(input: SignInInput): Promise<UserProfile>;
  signUp(input: SignUpInput): Promise<UserProfile>;
  signInDemo(): Promise<UserProfile>;
  signOut(): Promise<void>;
  updateProfile(patch: ProfilePatch): Promise<UserProfile>;
}

export class AuthError extends Error {}

const SESSION_KEY = '@radar053:user_v1';
const ACCOUNTS_KEY = '@radar053:accounts_v1';

const MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const joinedLabel = (d = new Date()) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

const DEMO_USER: UserProfile = {
  id: 'OP-053-01',
  name: 'Operador Alfa',
  handle: '@alfa.pelotas',
  email: 'operador@radar053.app',
  sector: 'centro',
  joinedAt: 'DEZ 2026',
};

type Accounts = Record<string, UserProfile>;

async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeJSON(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ambiente sem storage (preview): segue só em memória.
  }
}

function assertValid(...errors: (string | undefined)[]) {
  const first = errors.find(Boolean);
  if (first) throw new AuthError(first);
}

function newUser(name: string, email: string, sector: PelotasSectorId): UserProfile {
  return {
    id: `OP-053-${Math.floor(10 + Math.random() * 89)}`,
    name,
    handle: `@${(slugify(name) || 'operador').slice(0, 20)}.053`,
    email,
    sector,
    joinedAt: joinedLabel(),
  };
}

/**
 * MODO LOCAL (desenvolvimento): sem servidor e SEM verificação de senha.
 * As contas ficam no aparelho só para construir as telas.
 * Regras já aplicadas aqui e que o backend deve manter:
 * - e-mail normalizado (minúsculo, sem espaços);
 * - cadastro com e-mail já existente é recusado;
 * - @handle único entre as contas.
 */
export const localAuthService: AuthService = {
  async getSession() {
    return readJSON<UserProfile>(SESSION_KEY);
  },

  async signIn({ email, password }) {
    assertValid(validateEmail(email), validatePassword(password));
    const normalized = normalizeEmail(email);
    const accounts = (await readJSON<Accounts>(ACCOUNTS_KEY)) ?? {};
    let user = accounts[normalized];
    if (!user) {
      // Modo local: primeiro acesso com um e-mail cria a conta na hora.
      const prefix = normalized.split('@')[0] || 'operador';
      const name = prefix.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      user = newUser(name, normalized, 'centro');
      accounts[normalized] = user;
      await writeJSON(ACCOUNTS_KEY, accounts);
    }
    await writeJSON(SESSION_KEY, user);
    return user;
  },

  async signUp({ name, email, password, sector }) {
    assertValid(validateName(name), validateEmail(email), validatePassword(password));
    const normalized = normalizeEmail(email);
    const accounts = (await readJSON<Accounts>(ACCOUNTS_KEY)) ?? {};
    if (accounts[normalized]) {
      throw new AuthError('Este e-mail já tem conta. Use a aba Entrar.');
    }
    const user = newUser(name.trim(), normalized, sector);
    accounts[normalized] = user;
    await writeJSON(ACCOUNTS_KEY, accounts);
    await writeJSON(SESSION_KEY, user);
    return user;
  },

  async signInDemo() {
    await writeJSON(SESSION_KEY, DEMO_USER);
    return DEMO_USER;
  },

  async signOut() {
    try {
      await AsyncStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  },

  async updateProfile(patch) {
    const current = await readJSON<UserProfile>(SESSION_KEY);
    if (!current) throw new AuthError('Sessão expirada. Entre novamente.');
    if (patch.name !== undefined) assertValid(validateName(patch.name));
    if (patch.handle !== undefined) {
      assertValid(validateHandle(patch.handle));
      const accounts = (await readJSON<Accounts>(ACCOUNTS_KEY)) ?? {};
      const taken = Object.values(accounts).some((u) => u.handle === patch.handle && u.email !== current.email);
      if (taken) throw new AuthError('Este @handle já está em uso.');
    }
    const updated: UserProfile = {
      ...current,
      ...patch,
      name: patch.name?.trim() ?? current.name,
      handle: patch.handle?.trim() ?? current.handle,
    };
    const accounts = (await readJSON<Accounts>(ACCOUNTS_KEY)) ?? {};
    if (updated.email !== DEMO_USER.email) {
      accounts[updated.email] = updated;
      await writeJSON(ACCOUNTS_KEY, accounts);
    }
    await writeJSON(SESSION_KEY, updated);
    return updated;
  },
};
