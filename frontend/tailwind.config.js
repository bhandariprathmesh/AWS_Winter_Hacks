/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          '"Noto Sans Devanagari"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        display: [
          'Inter',
          '"Noto Sans Devanagari"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        serifAccent: ['"Instrument Serif"', '"DM Serif Display"', 'Georgia', 'serif'],
      },
      colors: {
        cream: {
          50: '#FBF9F4',
          100: '#F7F5EE',
          200: '#EFECE1',
          300: '#E4DFCE',
        },
        sage: {
          50: '#F2F6EA',
          100: '#E6EED6',
          200: '#D4E2BC',
          300: '#BFD39C',
        },
        agri: {
          500: '#648536',
          600: '#4A6B1F',
          700: '#3C5818',
          800: '#2E4315',
          900: '#1D2C12',
        },
        fh: {
          forest: '#244D36',
          leaf: '#6B9B58',
          frost: '#B9DDEB',
          ice: '#EAF4F7',
          ink: '#1C2B22',
        },
        risk: {
          low: '#4A6B1F',
          moderate: '#D97706',
          high: '#EA580C',
          critical: '#DC2626',
        },
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(29, 44, 18, 0.05)',
        card: '0 12px 32px -12px rgba(29, 44, 18, 0.12)',
        editorial: '0 20px 45px -18px rgba(29, 44, 18, 0.20)',
      },
    },
  },
  plugins: [],
};
