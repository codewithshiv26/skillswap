/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--ss-canvas) / <alpha-value>)',
        surface: 'rgb(var(--ss-surface) / <alpha-value>)',
        ink: 'rgb(var(--ss-ink) / <alpha-value>)',
        muted: 'rgb(var(--ss-muted) / <alpha-value>)',
        line: 'rgb(var(--ss-line) / <alpha-value>)',
        cobalt: 'rgb(var(--ss-cobalt) / <alpha-value>)',
        riso: 'rgb(var(--ss-riso) / <alpha-value>)',
        highlighter: 'rgb(var(--ss-highlighter) / <alpha-value>)',
        teal: 'rgb(var(--ss-teal) / <alpha-value>)',
        danger: 'rgb(var(--ss-danger) / <alpha-value>)',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '1.25rem',
        ticket: '0.75rem',
      },
      boxShadow: {
        ss: '0 1px 2px rgb(22 33 58 / 0.06), 0 18px 40px -28px rgb(22 33 58 / 0.35)',
      },
    },
  },
  plugins: [],
};
