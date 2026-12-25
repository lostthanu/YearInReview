/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#07060e',
          900: '#0c0a18',
          850: '#120f24',
          800: '#191532',
        },
        cinemaViolet: {
          300: '#d8b4fe',
          400: '#c084fc',
          500: '#a855f7',
          600: '#8b5cf6',
          700: '#6d28d9',
        },
        cinemaOrange: {
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glowViolet: '0 0 32px -8px rgba(139, 92, 246, 0.45)',
        glowOrange: '0 0 32px -8px rgba(249, 115, 22, 0.42)',
      },
    },
  },
  plugins: [],
};
