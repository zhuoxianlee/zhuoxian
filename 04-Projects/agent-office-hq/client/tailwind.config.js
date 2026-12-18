/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'PingFang SC', 'Noto Sans SC', 'sans-serif'] },
    },
  },
  plugins: [],
};
