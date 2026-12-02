/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./menu.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#FDF2F4',
          100: '#FCE7EA',
          200: '#F7C3CB',
          300: '#EE94A4',
          400: '#DF5E77',
          500: '#C72E4E',
          600: '#A81839',
          700: '#8A0F2B',
          800: '#800020', // Classic Primary Deep Burgundy / Maroon
          900: '#5C0017',
          950: '#38000E',
        },
        warm: {
          50: '#FDFBF7',
          100: '#F9F5EB',
          200: '#F5EEDB',
          300: '#EDE2C4',
          400: '#E0CE9F',
          500: '#CBB276',
          beige: '#F5F5DC',
        },
        gold: {
          50: '#FEFCE8',
          100: '#FEF9C3',
          200: '#FEF08A',
          300: '#FDE047',
          400: '#FACC15',
          500: '#EAB308',
          600: '#CA8A04',
          accent: '#D4AF37',
        },
      },
      fontFamily: {
        arabic: ['"IBM Plex Sans Arabic"', 'Cairo', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Cairo', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        '2xs': '0 1px 2px rgba(56, 0, 14, 0.04)',
        xs: '0 1px 3px rgba(56, 0, 14, 0.06), 0 1px 2px -1px rgba(56, 0, 14, 0.04)',
        card: '0 1px 2px rgba(56, 0, 14, 0.04), 0 6px 18px -6px rgba(56, 0, 14, 0.07)',
        'card-hover': '0 4px 12px rgba(56, 0, 14, 0.06), 0 14px 28px -8px rgba(128, 0, 32, 0.16)',
        elevated: '0 14px 36px -10px rgba(56, 0, 14, 0.16), 0 4px 12px -4px rgba(56, 0, 14, 0.06)',
        dock: '-4px 0 28px -8px rgba(56, 0, 14, 0.09)',
        rail: '-2px 0 24px -4px rgba(56, 0, 14, 0.25)',
      },
      borderRadius: {
        xs: '0.375rem',
        '2xl': '1rem',
        '3xl': '1.375rem',
      },
      zIndex: {
        60: '60',
        70: '70',
      },
    },
  },
  plugins: [],
};
