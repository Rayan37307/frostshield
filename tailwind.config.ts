import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
      },
      colors: {
        night: '#0C2431',
        ink: '#11303F',
        slate: { DEFAULT: '#48606C' },
        line: '#D3DFE4',
        mist: '#EBF2F4',
        frost: { DEFAULT: '#1F7FB5', deep: '#12577F', pale: '#DCECF5' },
        ember: { DEFAULT: '#D9702B', deep: '#8F4210', pale: '#FBE9DB', glow: '#FFC08A' },
      },
    },
  },
  plugins: [],
};
export default config;
