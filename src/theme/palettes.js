/**
 * Paletas do app — FONTE ÚNICA das cores.
 *
 * Lido pelo tailwind.config.js (classes como bg-carbon-900) e pelo
 * src/theme/tokens.ts (PALETTE, usado em ícones e SVGs).
 *
 * Os nomes das escalas são PAPÉIS, não cores literais:
 *   carbon    → superfícies: 900 fundo da tela, 850 painel, 950 área rebaixada
 *               (inputs) e também a "tinta" sobre preenchimentos fortes,
 *               800 estado pressionado, 700 borda, 600 borda forte
 *   signal    → destaque (botões, seleção, marca)
 *   sage      → tinta: 100/200 texto principal, 300–500 secundário; 900 fundo de aviso OK
 *   telemetry → estados (ok / aviso / erro)
 *
 * Num tema claro os papéis invertem os tons (fundo claro, tinta escura) e os
 * componentes continuam iguais.
 *
 * Para trocar o tema do app inteiro, mude ACTIVE_THEME e reinicie o Metro
 * com cache limpo (npx expo start -c), porque o Tailwind lê isto no build.
 */

const PALETTES = {
  /** "Signal Paper" (claro) — papel branco, tinta preta, cinzas técnicos e vermelho sinal. */
  'signal-paper': {
    scheme: 'light',
    carbon: { 950: '#FAFAFA', 900: '#EDEDED', 850: '#FFFFFF', 800: '#E4E4E4', 700: '#D0D0D0', 600: '#9C9C9C' },
    signal: { 400: '#EE2B34', 500: '#D7141C', 600: '#A80E15', 900: '#F9D4D6', 950: '#FDEDEE' },
    sage: { 100: '#0A0A0A', 200: '#141414', 300: '#3A3A3A', 400: '#5C5C5C', 500: '#767676', 900: '#E7F4EC' },
    telemetry: { ok: '#0D7F49', warn: '#A86400', alert: '#C8102E' },
  },
};

const ACTIVE_THEME = 'signal-paper';

/** Só as escalas de cor (o Tailwind não aceita o campo `scheme`). */
function colorsOf(id) {
  const { scheme, ...colors } = PALETTES[id];
  return colors;
}

module.exports = {
  PALETTES,
  ACTIVE_THEME,
  ACTIVE_PALETTE: PALETTES[ACTIVE_THEME],
  ACTIVE_COLORS: colorsOf(ACTIVE_THEME),
};
