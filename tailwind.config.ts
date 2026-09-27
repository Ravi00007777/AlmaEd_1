import type { Config } from 'tailwindcss';

// Colours come from the CSS variables in src/app/globals.css (the single source of truth).
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (name: string, steps: number[]) => Object.fromEntries(steps.map((s) => [s, v(`${name}-${s}`)]));

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: scale('primary', [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]),
        accent: { DEFAULT: v('accent'), bright: v('accent-bright'), soft: v('accent-soft') },
        ink: { DEFAULT: v('ink'), muted: v('ink-muted'), subtle: v('ink-subtle'), faint: v('ink-faint') },
        line: { DEFAULT: v('line'), strong: v('line-strong') },
        canvas: v('canvas'),
        surface: { DEFAULT: v('surface'), muted: v('surface-muted') },
        success: { DEFAULT: v('success'), soft: v('success-soft'), line: v('success-line') },
        warning: { DEFAULT: v('warning'), soft: v('warning-soft'), line: v('warning-line') },
        danger: { DEFAULT: v('danger'), soft: v('danger-soft'), line: v('danger-line') },
        info: { DEFAULT: v('info'), soft: v('info-soft'), line: v('info-line') },
        role: { DEFAULT: v('role'), soft: v('role-soft') },
      },
      // sm: badges/chips · md: buttons/inputs · lg/xl: cards, tables, dialogs · full: avatars
      borderRadius: {
        sm: '6px',
        DEFAULT: '6px',
        md: '8px',
        lg: '12px',
        xl: '12px',
        '2xl': '16px',
      },
      // xs: inputs · sm: cards at rest · md: hover/raised · lg: drawers, dialogs
      boxShadow: {
        xs: '0 1px 2px 0 rgb(15 23 42 / 0.05)',
        sm: '0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.06)',
        md: '0 4px 8px -2px rgb(15 23 42 / 0.08), 0 2px 4px -2px rgb(15 23 42 / 0.05)',
        lg: '0 12px 24px -6px rgb(15 23 42 / 0.14), 0 4px 8px -4px rgb(15 23 42 / 0.06)',
        xl: '0 20px 40px -12px rgb(15 23 42 / 0.2)',
      },
      transitionDuration: {
        DEFAULT: '180ms',
      },
    },
  },
  plugins: [],
};

export default config;
