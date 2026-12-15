import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: 'var(--color-surface)',
          elevated: 'var(--color-surface-elevated)',
          card: 'var(--color-surface-card)',
          hover: 'var(--color-surface-hover)',
        },
        border: 'var(--color-border)',
        primary: 'var(--color-text-primary)',
        secondary: 'var(--color-text-secondary)',
        muted: 'var(--color-text-muted)',
        brand: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
        },
        accent: {
          DEFAULT: 'var(--color-accent)',
          subtle: 'var(--color-accent-subtle)',
        },
        threat: {
          critical: 'var(--color-threat-critical)',
          high: 'var(--color-threat-high)',
          medium: 'var(--color-threat-medium)',
          low: 'var(--color-threat-low)',
        },
        status: {
          info: 'var(--color-status-info)',
          success: 'var(--color-status-success)',
          warning: 'var(--color-status-warning)',
          error: 'var(--color-status-error)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
      spacing: {
        page: 'var(--spacing-page)',
        section: 'var(--spacing-section)',
        card: 'var(--spacing-card)',
        'sidebar-expanded': 'var(--sidebar-width-expanded)',
        'sidebar-collapsed': 'var(--sidebar-width-collapsed)',
        footer: 'var(--footer-height)',
      },
      boxShadow: {
        'token-sm': 'var(--shadow-sm)',
        'token-md': 'var(--shadow-md)',
        'token-lg': 'var(--shadow-lg)',
        'accent-glow': 'var(--shadow-accent-glow)',
      },
    },
  },
  plugins: [],
} satisfies Config;
