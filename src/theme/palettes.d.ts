type Scale<K extends string | number> = Record<K, string>;

export interface PaletteColors {
  carbon: Scale<950 | 900 | 850 | 800 | 700 | 600>;
  signal: Scale<400 | 500 | 600 | 900 | 950>;
  sage: Scale<100 | 200 | 300 | 400 | 500 | 900>;
  telemetry: Scale<'ok' | 'warn' | 'alert'>;
}

export interface Palette extends PaletteColors {
  scheme: 'light' | 'dark';
}

export type ThemePresetId = 'signal-paper';

export const PALETTES: Record<ThemePresetId, Palette>;
export const ACTIVE_THEME: ThemePresetId;
export const ACTIVE_PALETTE: Palette;
export const ACTIVE_COLORS: PaletteColors;
