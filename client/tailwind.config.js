/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff2e9',
          100: '#ffe3cf',
          500: '#b85a31',
          600: '#a1431e',
          700: '#813416',
        },
      },
      fontFamily: {
        sans: ['"PingFang TC"', '"Microsoft JhengHei"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
