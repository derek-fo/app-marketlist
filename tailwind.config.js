const { ACTIVE_COLORS } = require('./src/theme/palettes');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Cores vêm de src/theme/palettes.js (troque ACTIVE_THEME lá).
      colors: ACTIVE_COLORS,
      fontFamily: {
        sans: ['SpaceGrotesk_400Regular', 'System'],
        'sans-medium': ['SpaceGrotesk_500Medium', 'System'],
        'sans-semibold': ['SpaceGrotesk_600SemiBold', 'System'],
        display: ['SpaceGrotesk_700Bold', 'System'],
        mono: ['JetBrainsMono_400Regular', 'monospace'],
        'mono-medium': ['JetBrainsMono_500Medium', 'monospace'],
        'mono-bold': ['JetBrainsMono_700Bold', 'monospace'],
      },
    },
  },
  plugins: [],
};
