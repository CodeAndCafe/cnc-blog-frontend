import type { Config } from 'tailwindcss';
const defaultTheme = require('tailwindcss/defaultTheme');

const config = {
  darkMode: ['class'],
  content: [
    './src/**/*.{ts,tsx}',
    '!./src/**/*.test.{ts,tsx}',
    '!./src/routes/__root.tsx',
    '!./src/routes/index.tsx',
    '!./src/layouts/**/*.{ts,tsx}',
    '!./src/templates/Header.tsx',
    '!./src/templates/HeaderMobileDrawer.tsx',
    '!./src/templates/Footer.tsx',
    '!./src/components/pages/HomeClient.tsx',
    '!./src/components/pages/BlogDetailClient.tsx',
    '!./src/components/pages/BlogDetailPending.tsx',
    '!./src/components/post-blog.tsx',
    '!./src/components/base/BaseTab.tsx',
    '!./src/components/brand/**/*.{ts,tsx}',
    '!./src/components/ui/button.tsx',
    '!./src/components/ui/pagination*.{ts,tsx}',
    '!./src/components/ui/skeleton.tsx',
    '!./src/components/chat/PostShareActions.tsx',
    '!./src/components/chat/ChatAvatar.tsx',
    '!./src/components/share/**/*.{ts,tsx}',
    '!./src/components/WinterSnowfall.tsx',
  ],
  prefix: '',
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      ringColor: {
        DEFAULT: 'hsl(var(--ring))',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'cnc-loading-move': {
          '0%, 100%': { left: '0' },
          '50%': { left: 'calc(100% - 100px)' },
        },
        'chat-quote-pulse': {
          '0%': {
            boxShadow: '0 0 0 0 hsl(var(--primary) / 0.55)',
          },
          '35%': {
            boxShadow: '0 0 0 6px hsl(var(--primary) / 0.25)',
          },
          '70%': {
            boxShadow: '0 0 0 3px hsl(var(--primary) / 0.35)',
          },
          '100%': {
            boxShadow: '0 0 0 0 hsl(var(--primary) / 0)',
          },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'cnc-loading-move': 'cnc-loading-move 4s linear infinite',
        'chat-quote-pulse': 'chat-quote-pulse 1.5s ease-out',
      },
    },
    screens: {
      sm: '640px',
      // => @media (min-width: 640px) { ... }

      md: '800px',
      // => @media (min-width: 800px) { ... }

      lg: '1024px',
      // => @media (min-width: 1024px) { ... }

      xl: '1280px',
      // => @media (min-width: 1280px) { ... }

      '2xl': '1536px',
      // => @media (min-width: 1536px) { ... }
    },
    fontFamily: {
      sans: ['var(--font-sans)', ...defaultTheme.fontFamily.sans],
      serif: ['var(--font-serif)', ...defaultTheme.fontFamily.serif],
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config;

export default config;
