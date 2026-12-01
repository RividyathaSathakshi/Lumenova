/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#F8F7FC',
        ink: { DEFAULT: '#28332F', 2: '#4A5551', 3: '#6E7773', 4: '#9AA19E' },
        line: '#E7E3F1',
        lavender: {
          50: '#F4F1FB',
          100: '#EAE5F7',
          200: '#D8CFF0',
          300: '#BCAEE3',
          400: '#A391D6',
          500: '#8B79C9',
          600: '#6F5CB2',
          700: '#5A4995',
          800: '#463A73',
        },
        sage: { 50: '#F0F6F0', 100: '#DCEBDD', 300: '#A9CBAD', 600: '#3F7A50', 700: '#2F6340' },
        amber: { 50: '#FCF5E6', 100: '#F8E9C6', 700: '#8A5B00' },
        rose: { 50: '#FBEFF1', 100: '#F6DDE1', 700: '#A2384B' },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(40,51,47,0.04), 0 8px 24px -8px rgba(70,58,115,0.12)',
        lift: '0 2px 4px rgba(40,51,47,0.04), 0 20px 48px -16px rgba(70,58,115,0.22)',
        ring: '0 0 0 1px rgba(139,121,201,0.18)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      maxWidth: {
        hero: '42.5rem',
      },
    },
  },
  plugins: [],
};
