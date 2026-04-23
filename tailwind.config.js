/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        stone: {
          50: '#fafaf9',
          100: '#f5f5f4',
          200: '#e7e5e4',
          300: '#d6d3d1',
          400: '#a8a29e',
          500: '#78716c',
          600: '#57534e',
          700: '#44403c',
          800: '#292524',
          900: '#1c1917',
          950: '#0c0a09',
        },
        sage: {
          50: '#f0f4f0',
          100: '#dde8dd',
          200: '#bed2be',
          300: '#96b496',
          400: '#6d956d',
          500: '#4e764e',
          600: '#3c5e3c',
          700: '#2f4a2f',
          800: '#263c26',
          900: '#1e301e',
        },
        mist: {
          50: '#f0f4f8',
          100: '#d9e8f0',
          200: '#b3d1e2',
          300: '#7db3cc',
          400: '#4a93b3',
          500: '#2d7a99',
          600: '#226180',
          700: '#1a4e68',
          800: '#143d52',
          900: '#0f2e3e',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'monospace'],
      },
      typography: (theme) => ({
        stone: {
          css: {
            '--tw-prose-body': theme('colors.stone[700]'),
            '--tw-prose-headings': theme('colors.stone[800]'),
            '--tw-prose-code': theme('colors.stone[800]'),
            '--tw-prose-pre-bg': theme('colors.stone[100]'),
          }
        }
      })
    },
  },
  plugins: [],
}
