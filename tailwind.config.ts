import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF9F6',
        surface: '#FFFFFF',
        elevated: '#F3F0F4',
        ink: {
          DEFAULT: '#1C1B1E',
          secondary: '#2B2A2D',
          muted: '#5F5E61',
        },
        border: '#E4E1E6',
        accent: {
          DEFAULT: '#D96B27',
          hover: '#C25B1B',
          soft: '#FFEDE6',
          foreground: '#FFFFFF',
        },
        success: '#2E7D32',
        danger: '#C62828',
        emerald: {
          pos: '#2E7D32',
        },
        amber: {
          pos: '#D96B27',
        },
      },
      borderRadius: {
        figma: 'var(--radius-figma)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
