/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FAF8F5',
        'paper-card': '#FFFFFF',
        'paper-warm': '#F3EFE8',
        'ink-cafe': '#7C4A2D',
        'ink-temple': '#3B5249',
        'ink-food': '#A63A3A',
        'ink-tour': '#2B4C7E',
        'ink-etc': '#5A626A',
      },
      fontFamily: {
        sans: [
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          'Apple SD Gothic Neo',
          'Noto Sans KR',
          'sans-serif',
        ],
        serif: ['Noto Serif KR', 'Batang', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
