/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        bp: {
          bg: 'var(--bg)',
          panel: 'var(--panel)',
          elevated: 'var(--panel-elevated)',
          line: 'var(--line)',
          text: 'var(--text)',
          muted: 'var(--muted)',
          amber: 'var(--accent-amber)',
          teal: 'var(--accent-teal)',
          danger: 'var(--danger)',
          info: 'var(--info)',
        },
      },
    },
  },
  plugins: [],
};
