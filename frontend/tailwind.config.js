/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Sage Green & Warm White Palette
        sage: {
          50:  '#F0F5ED',
          100: '#E8F0E5',
          200: '#DCE8D7',
          300: '#C9D6C5',
          400: '#A7C4A0',
          500: '#6F9474',
          600: '#4D7C5B', // Primary Sage Green
          700: '#3E684B', // Primary Hover
          800: '#2E4C38',
          900: '#29382E', // Deep Forest Green
        },
        forest: {
          DEFAULT: '#29382E',
          light: '#3D5244',
          dark: '#1C2720',
        },
        warm: {
          50:  '#FAFAF5', // Main Background
          100: '#F3F5EF', // Secondary Background
          200: '#E8EDE5', // Subtle Divider
          300: '#DCE5D8', // Default Border
          400: '#C9D6C5', // Input Border
        },
        // Text Palette
        text: {
          primary:   '#29382E',
          secondary: '#5E6B60',
          muted:     '#788278',
        },
        // Semantic Medical Palette
        semantic: {
          success: '#357A4A',
          warning: '#A66A18',
          error:   '#B54747',
          info:    '#3E6F91',
        },
      },
      fontFamily: {
        sans: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        card: '14px',
        control: '8px',
      },
      boxShadow: {
        card: '0 2px 10px rgba(41, 56, 46, 0.05)',
        'card-hover': '0 4px 18px rgba(41, 56, 46, 0.09)',
        dropdown: '0 10px 25px -5px rgba(41, 56, 46, 0.1)',
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
