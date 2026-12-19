import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './design-system/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        /* DocuNest Brand Palette (from ui-ux-pro-max) */
        primary: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          active: 'var(--color-primary-active)',
          subtle: 'var(--color-primary-subtle)',
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488', // Core Brand
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
          950: '#042f2e',
        },
        secondary: {
          DEFAULT: 'var(--color-secondary)',
          hover: 'var(--color-secondary-hover)',
          subtle: 'var(--color-secondary-subtle)',
        },
        cta: {
          DEFAULT: 'var(--color-cta)',
          hover: 'var(--color-cta-hover)',
          active: 'var(--color-cta-active)',
          subtle: 'var(--color-cta-subtle)',
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316', // Core Action Accent
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
        },
        canvas: {
          DEFAULT: 'var(--bg-canvas)',
        },
        surface: {
          DEFAULT: 'var(--bg-surface)',
          hover: 'var(--bg-surface-hover)',
          active: 'var(--bg-surface-active)',
          sidebar: 'var(--bg-sidebar)',
          header: 'var(--bg-header)',
        },
        border: {
          subtle: 'var(--border-subtle)',
          DEFAULT: 'var(--border-default)',
          default: 'var(--border-default)',
          strong: 'var(--border-strong)',
        },
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          disabled: 'var(--text-disabled)',
          brand: 'var(--text-brand)',
        },
        /* File Type Semantic Colors */
        file: {
          pdf: {
            DEFAULT: 'var(--file-pdf)',
            bg: 'var(--file-pdf-bg)',
            border: 'var(--file-pdf-border)',
          },
          doc: {
            DEFAULT: 'var(--file-doc)',
            bg: 'var(--file-doc-bg)',
            border: 'var(--file-doc-border)',
          },
          xls: {
            DEFAULT: 'var(--file-xls)',
            bg: 'var(--file-xls-bg)',
            border: 'var(--file-xls-border)',
          },
          ppt: {
            DEFAULT: 'var(--file-ppt)',
            bg: 'var(--file-ppt-bg)',
            border: 'var(--file-ppt-border)',
          },
          img: {
            DEFAULT: 'var(--file-img)',
            bg: 'var(--file-img-bg)',
            border: 'var(--file-img-border)',
          },
          media: {
            DEFAULT: 'var(--file-media)',
            bg: 'var(--file-media-bg)',
            border: 'var(--file-media-border)',
          },
          zip: {
            DEFAULT: 'var(--file-zip)',
            bg: 'var(--file-zip-bg)',
            border: 'var(--file-zip-border)',
          },
          code: {
            DEFAULT: 'var(--file-code)',
            bg: 'var(--file-code-bg)',
            border: 'var(--file-code-border)',
          },
        },
        status: {
          success: 'var(--color-success)',
          'success-bg': 'var(--color-success-bg)',
          warning: 'var(--color-warning)',
          'warning-bg': 'var(--color-warning-bg)',
          danger: 'var(--color-danger)',
          'danger-bg': 'var(--color-danger-bg)',
          info: 'var(--color-info)',
          'info-bg': 'var(--color-info-bg)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        xl: 'var(--shadow-xl)',
        floating: 'var(--shadow-floating)',
        focus: 'var(--shadow-focus)',
        'cta-focus': 'var(--shadow-cta-focus)',
      },
      borderRadius: {
        xs: 'var(--radius-xs)',
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
      },
      transitionDuration: {
        fast: 'var(--duration-fast)',
        normal: 'var(--duration-normal)',
        slow: 'var(--duration-slow)',
      },
    },
  },
  plugins: [],
};

export default config;
