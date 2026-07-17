/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      keyframes: {
        pulse_ring: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(239,68,68,0.4)' },
          '50%':      { boxShadow: '0 0 0 8px rgba(239,68,68,0)' }
        },
        pulse_amber: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(245,158,11,0.35)' },
          '50%':      { boxShadow: '0 0 0 6px rgba(245,158,11,0)' }
        },
        tremor: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%':      { transform: 'translateX(-2px)' },
          '40%':      { transform: 'translateX(2px)' },
          '60%':      { transform: 'translateX(-1px)' },
          '80%':      { transform: 'translateX(1px)' }
        }
      },
      animation: {
        pulse_ring:  'pulse_ring 1.5s ease-in-out infinite',
        pulse_amber: 'pulse_amber 2s ease-in-out infinite',
        tremor:      'tremor 0.4s ease-in-out'
      }
    }
  },
  plugins: []
};
