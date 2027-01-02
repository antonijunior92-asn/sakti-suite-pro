/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{js,html,css}',
    './web/**/*.{js,html,css}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        navy: {
          DEFAULT: '#0f172a',
          800: '#1e293b',
          900: '#0f172a',
          950: '#090f1d',
        },
        teal: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
        },
      },
      borderRadius: {
        xl: '0.75rem',
        '2xl': '1rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 12px rgba(15, 23, 42, 0.03)',
        panel: '-8px 0 32px rgba(15, 23, 42, 0.18)',
        toast: '0 10px 25px -5px rgba(15, 23, 42, 0.25), 0 4px 10px -4px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};
