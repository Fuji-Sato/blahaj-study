/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        haj: {
          DEFAULT: '#5B7C99', // dusty slate blue — primary / headers
          deep: '#43607A', // deeper ocean blue — hover / secondary
          ice: '#F4F8FB', // soft ice background
          coral: '#F4A29E', // shark-mouth pink — highlights / progress
          'coral-deep': '#E8857F',
          line: '#DCE6EF', // subtle slate borders
          mist: '#EAF1F7',
          ink: '#2B3A4A',
          muted: '#6B7F92',
        },
      },
      fontFamily: {
        sans: ['Nunito', 'ui-rounded', '"SF Pro Rounded"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(43,58,74,0.04), 0 4px 16px rgba(91,124,153,0.08)',
        lift: '0 2px 4px rgba(43,58,74,0.06), 0 12px 32px rgba(91,124,153,0.16)',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0) rotate(-1.5deg)' },
          '50%': { transform: 'translateY(-7px) rotate(1.5deg)' },
        },
        hop: {
          '0%, 100%': { transform: 'translateY(0) scale(1, 1)' },
          '20%': { transform: 'translateY(2px) scale(1.06, 0.94)' },
          '45%': { transform: 'translateY(-16px) scale(0.96, 1.05) rotate(-4deg)' },
          '70%': { transform: 'translateY(0) scale(1.05, 0.95)' },
          '85%': { transform: 'translateY(-4px) scale(1, 1) rotate(2deg)' },
        },
        doze: {
          '0%, 100%': { transform: 'translateY(2px) rotate(-3deg)' },
          '50%': { transform: 'translateY(5px) rotate(1deg)' },
        },
        focus: {
          '0%, 100%': { transform: 'translateY(0) rotate(0deg)' },
          '50%': { transform: 'translateY(-3px) rotate(-1deg)' },
        },
        scribble: {
          '0%, 100%': { transform: 'rotate(0deg) translateX(0)' },
          '25%': { transform: 'rotate(-8deg) translateX(-1px)' },
          '75%': { transform: 'rotate(6deg) translateX(1px)' },
        },
        // tail wag pivots at the tail base; it lags the body sway a little for an organic S-curve
        'tail-wag': {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '22%': { transform: 'rotate(-15deg)' },
          '50%': { transform: 'rotate(3deg)' },
          '72%': { transform: 'rotate(12deg)' },
        },
        'back-sway': {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '25%': { transform: 'rotate(-3deg)' },
          '75%': { transform: 'rotate(2.5deg)' },
        },
        point: {
          '0%, 100%': { transform: 'rotate(0deg) translateX(0)' },
          '50%': { transform: 'rotate(-6deg) translateX(-2px)' },
        },
        'bubble-rise': {
          '0%': { opacity: '0', transform: 'translate(0, 0) scale(0.5)' },
          '15%': { opacity: '0.9' },
          '100%': { opacity: '0', transform: 'translate(var(--dx, 0px), -52px) scale(1.15)' },
        },
        squeak: {
          '0%, 100%': { transform: 'scale(1, 1) translateY(0)' },
          '20%': { transform: 'scale(1.12, 0.86) translateY(4px)' },
          '45%': { transform: 'scale(0.92, 1.1) translateY(-12px)' },
          '70%': { transform: 'scale(1.04, 0.97) translateY(0)' },
        },
        nod: {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '20%, 60%': { transform: 'rotate(-7deg) translateY(2px)' },
          '40%, 80%': { transform: 'rotate(2deg)' },
        },
        yawn: {
          '0%, 100%': { transform: 'scale(1, 1)' },
          '35%, 65%': { transform: 'scale(0.97, 1.08) translateY(-3px) rotate(-3deg)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-5px)' },
          '40%, 80%': { transform: 'translateX(5px)' },
        },
        water: {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '0 72px' },
        },
        'snack-pop': {
          '0%': { opacity: '0', transform: 'translate(-50%, 0) scale(0.4)' },
          '30%': { opacity: '1', transform: 'translate(-50%, -26px) scale(1.15)' },
          '100%': { opacity: '0', transform: 'translate(-50%, -60px) scale(0.9)' },
        },
        swim: {
          '0%, 100%': { transform: 'translateY(0) rotate(-3deg)' },
          '50%': { transform: 'translateY(-5px) rotate(3deg)' },
        },
        wag: {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '50%': { transform: 'rotate(-14deg)' },
        },
        blink: {
          '0%, 94%, 100%': { transform: 'scaleY(1)' },
          '97%': { transform: 'scaleY(0.1)' },
        },
        zzz: {
          '0%': { opacity: '0', transform: 'translate(0, 0) scale(0.7)' },
          '30%': { opacity: '1' },
          '100%': { opacity: '0', transform: 'translate(14px, -22px) scale(1.15)' },
        },
        twinkle: {
          '0%, 100%': { opacity: '0', transform: 'scale(0.4) rotate(0deg)' },
          '50%': { opacity: '1', transform: 'scale(1) rotate(45deg)' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.92) translateY(4px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'card-in': {
          '0%': { opacity: '0', transform: 'translateY(10px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'fish-feed': {
          '0%': { opacity: '0', transform: 'translate(-110px, 34px) rotate(-10deg) scale(1)' },
          '15%': { opacity: '1' },
          '55%': { transform: 'translate(-55px, -22px) rotate(12deg) scale(0.95)' },
          '100%': { opacity: '0', transform: 'translate(0, 0) rotate(0deg) scale(0.25)' },
        },
        'slide-in': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
      },
      animation: {
        float: 'float 3.6s ease-in-out infinite',
        hop: 'hop 0.9s cubic-bezier(.3,.7,.4,1) infinite',
        doze: 'doze 4.5s ease-in-out infinite',
        focus: 'focus 2.4s ease-in-out infinite',
        'tail-fast': 'tail-wag 0.42s ease-in-out infinite',
        'tail-mid': 'tail-wag 0.75s ease-in-out infinite',
        'tail-cozy': 'tail-wag 2.6s ease-in-out infinite',
        'sway-fast': 'back-sway 0.42s ease-in-out infinite',
        'sway-mid': 'back-sway 0.75s ease-in-out infinite',
        'sway-cozy': 'back-sway 2.6s ease-in-out infinite',
        point: 'point 0.9s ease-in-out infinite',
        'bubble-rise': 'bubble-rise 1.3s ease-out forwards',
        squeak: 'squeak 0.6s cubic-bezier(.3,.7,.4,1)',
        nod: 'nod 1.1s ease-in-out',
        'nod-loop': 'nod 2.2s ease-in-out infinite',
        yawn: 'yawn 1.6s ease-in-out',
        'yawn-loop': 'yawn 3s ease-in-out infinite',
        shake: 'shake 0.4s ease-in-out',
        water: 'water 1.1s linear infinite',
        'snack-pop': 'snack-pop 0.9s ease-out forwards',
        swim: 'swim 0.7s ease-in-out infinite',
        scribble: 'scribble 0.5s ease-in-out infinite',
        wag: 'wag 0.45s ease-in-out infinite',
        'wag-slow': 'wag 2.4s ease-in-out infinite',
        blink: 'blink 4.2s ease-in-out infinite',
        zzz: 'zzz 2.7s ease-out infinite',
        twinkle: 'twinkle 1.2s ease-in-out infinite',
        'pop-in': 'pop-in 0.28s cubic-bezier(.2,.9,.3,1.2) both',
        'card-in': 'card-in 0.3s ease-out both',
        'fish-feed': 'fish-feed 0.95s cubic-bezier(.45,.05,.55,.95) forwards',
        'slide-in': 'slide-in 0.25s ease-out both',
        'fade-in': 'fade-in 0.2s ease-out both',
      },
    },
  },
  plugins: [],
};
