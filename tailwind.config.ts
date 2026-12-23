import type { Config } from 'tailwindcss';

export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'hsl(var(--bg-canvas))',
        surface: 'hsl(var(--bg-surface))',
        elevated: 'hsl(var(--bg-elevated))',
        ink: {
          DEFAULT: 'hsl(var(--text-primary))',
          muted: 'hsl(var(--text-muted))',
        },
        border: 'hsl(var(--border-subtle))',
        accent: {
          DEFAULT: 'hsl(var(--accent-primary))',
          hover: 'hsl(var(--accent-hover))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        emerald: {
          pos: '#10B981',
        },
        amber: {
          pos: '#F59E0B',
        },
        danger: 'hsl(var(--status-danger))',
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
