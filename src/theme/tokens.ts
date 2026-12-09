import { ACTIVE_COLORS, ACTIVE_PALETTE, ACTIVE_THEME, PALETTES, type ThemePresetId } from './palettes';

export type { ThemePresetId } from './palettes';
export { ACTIVE_THEME } from './palettes';

/** Paleta ativa (definida em ./palettes.js) para ícones, SVGs e estilos inline. */
export const PALETTE = ACTIVE_COLORS;

/** 'light' ou 'dark' — usado na barra de status. */
export const COLOR_SCHEME = ACTIVE_PALETTE.scheme;

export const PELOTAS_SECTORS = [
  { id: 'centro', label: 'Centro', code: 'SEC-01', coords: '-31.7654, -52.3376' },
  { id: 'tres-vendas', label: 'Três Vendas', code: 'SEC-02', coords: '-31.7341, -52.3338' },
  { id: 'areal', label: 'Areal', code: 'SEC-03', coords: '-31.7582, -52.3114' },
  { id: 'fragata', label: 'Fragata', code: 'SEC-04', coords: '-31.7599, -52.3782' },
  { id: 'laranjal', label: 'Laranjal', code: 'SEC-05', coords: '-31.7618, -52.2305' },
  { id: 'porto', label: 'Porto / São Gonçalo', code: 'SEC-06', coords: '-31.7812, -52.3291' },
] as const;

export type PelotasSectorId = (typeof PELOTAS_SECTORS)[number]['id'];

export const SEARCH_RADIUS_OPTIONS = [1, 3, 5, 10, 20] as const;
export type SearchRadiusKm = (typeof SEARCH_RADIUS_OPTIONS)[number];

const swatch = (id: ThemePresetId): [string, string, string] => [
  PALETTES[id].carbon[900],
  PALETTES[id].signal[500],
  PALETTES[id].sage[200],
];

/** Temas disponíveis no código. Só o ACTIVE_THEME está compilado no app. */
export const THEME_PRESETS: {
  id: ThemePresetId;
  name: string;
  code: string;
  description: string;
  swatches: [string, string, string];
}[] = [
  {
    id: 'signal-paper',
    name: 'Signal Paper // Light Tech',
    code: 'THM-02',
    description: 'Papel branco, tinta preta, cinzas técnicos e vermelho sinal.',
    swatches: swatch('signal-paper'),
  },
];

export const isActiveTheme = (id: ThemePresetId) => id === ACTIVE_THEME;
