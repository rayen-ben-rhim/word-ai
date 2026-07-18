/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: {
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e4e4e7',
          300: '#d4d4d8',
          800: '#27272a',
          900: '#18181b',
          950: '#09090b'
        },
        accent: {
          DEFAULT: '#4146F8',
          hover: '#3539d4',
          soft: '#EEF0FE'
        },
        ink: {
          DEFAULT: '#1c1917',
          muted: '#78716c',
          faint: '#a8a29e'
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
        reading: ['"Source Serif 4"', 'Georgia', 'serif'],
        serif: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
        mono: ['JetBrains Mono', 'Menlo', 'monospace']
      },
      keyframes: {
        'chat-in': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        'pulse-dot': {
          '0%, 80%, 100%': { opacity: '0.35', transform: 'scale(0.85)' },
          '40%': { opacity: '1', transform: 'scale(1)' }
        },
        'soft-glow': {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '0.7' }
        }
      },
      animation: {
        'chat-in': 'chat-in 0.35s ease-out both',
        'pulse-dot': 'pulse-dot 1.2s ease-in-out infinite',
        'soft-glow': 'soft-glow 3s ease-in-out infinite'
      }
    }
  },
  plugins: []
}
