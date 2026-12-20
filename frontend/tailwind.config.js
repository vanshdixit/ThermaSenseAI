/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#080F14',
          secondary: '#101C24',
          card: '#14232D',
        },
        accent: {
          teal: '#2DD4BF',
          sky: '#38BDF8',
        },
        text: {
          primary: '#F1F5F9',
          secondary: '#94A3B8',
        },
        heat: {
          cool: '#0EA5E9',
          mild: '#22C55E',
          warm: '#EAB308',
          hot: '#F97316',
          extreme: '#DC2626',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(45, 212, 191, 0.14)',
        'glow-sky': '0 0 24px rgba(56, 189, 248, 0.14)',
        panel: '0 12px 36px rgba(2, 6, 12, 0.45)',
      },
      backgroundImage: {
        'grid-pattern':
          'radial-gradient(rgba(45, 212, 191, 0.08) 1px, transparent 1px)',
      },
      backgroundSize: {
        'grid-24': '24px 24px',
      },
    },
  },
  plugins: [],
};
