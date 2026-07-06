/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: '#151327',
        paper: '#F7F6FB',
        indigo: {
          50: '#EEEBFF',
          100: '#DCD6FF',
          400: '#7C6CF0',
          500: '#5B4CE6',
          600: '#463AC2',
          700: '#332C8F',
        },
        cobalt: {
          400: '#4E7DF0',
          500: '#2E5FE0',
        },
        grid: '#8B7FE8',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      backgroundImage: {
        'ruler-grid':
          'linear-gradient(rgba(139,127,232,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(139,127,232,0.08) 1px, transparent 1px)',
      },
      boxShadow: {
        glass: '0 8px 32px rgba(91, 76, 230, 0.12)',
        'glass-lg': '0 20px 60px rgba(91, 76, 230, 0.18)',
      },
    },
  },
  plugins: [],
}
