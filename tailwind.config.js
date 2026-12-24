/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#F8F7F2',
        surface: '#FFFFFF',
        sage: {
          50: '#F3F6F3',
          100: '#E5EDE7',
          200: '#CDDCD2',
          300: '#B0C7B8',
          400: '#8FA895',
          500: '#75917E',
          600: '#5C7666',
          700: '#455B4B',
          800: '#36473C',
          900: '#2B382F',
        },
        charcoal: '#30352F',
        warmgray: {
          50: '#F1F1EC',
          100: '#E8E7DF',
          200: '#DDDCD3',
          300: '#C6C5BC',
          400: '#9C9D93',
          500: '#777A72',
          600: '#5E615A',
          700: '#4A4D46',
        },
        success: '#5F8D6B',
        warning: '#D9A441',
        danger: '#B3564D',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(48, 53, 47, 0.05), 0 2px 8px rgba(48, 53, 47, 0.06)',
        raised: '0 4px 16px rgba(48, 53, 47, 0.10)',
        sheet: '0 -8px 32px rgba(48, 53, 47, 0.16)',
      },
    },
  },
  plugins: [],
};
