/** @type {import('tailwindcss').Config} */
const px = (n) => `${n / 16}rem`;

// Spacing scale is locked to 0/2/4/8/12/16/24/32/40/48/64/80/96px.
const spacing = {
  0: '0px',
  px: '1px', // hairline borders only
  0.5: px(2),
  1: px(4),
  2: px(8),
  3: px(12),
  4: px(16),
  6: px(24),
  8: px(32),
  10: px(40),
  12: px(48),
  16: px(64),
  20: px(80),
  24: px(96),
};

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    spacing,
    fontFamily: {
      sans: ['Manrope', 'system-ui', 'sans-serif'],
    },
    fontWeight: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
    },
    extend: {
      colors: {
        ink: { DEFAULT: '#0A0A0A', 2: '#3D3D3D', 3: '#6B6B6B', 4: '#9A9A9A' },
        line: '#E7E7E5',
        surface: { DEFAULT: '#FFFFFF', 2: '#F6F6F4', 3: '#EEEEEB' },
        good: { DEFAULT: '#1F7A4D', soft: '#E3F3EA' },
        warn: { DEFAULT: '#8A6A00', soft: '#FBF1CF' },
        bad: { DEFAULT: '#B42318', soft: '#FDE7E5' },
      },
      maxWidth: {
        hero: '680px',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      transitionDuration: {
        DEFAULT: '500ms',
      },
    },
  },
  plugins: [],
};
