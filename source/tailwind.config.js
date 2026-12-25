/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B0F17',
        gold: { DEFAULT: '#D4AF37', soft: '#E9D48B', dim: '#8C7426' },
        crimson: '#E63946',
        steel: '#6C8EAD',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Cormorant"', '"EB Garamond"', '"Iowan Old Style"', '"Palatino Linotype"', 'Palatino', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      boxShadow: { glow: '0 0 24px rgba(212,175,55,0.25)' },
      transitionTimingFunction: { 'out-soft': 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [],
};
