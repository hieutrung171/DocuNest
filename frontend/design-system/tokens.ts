/**
 * DocuNest - TypeScript Design System Tokens
 * Allows type-safe access to tokens inside React components, charts, or canvas previewers.
 */

export const colors = {
  primary: {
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
  },
  secondary: '#14b8a6',
  cta: {
    50: '#fff7ed',
    100: '#ffedd5',
    400: '#fb923c',
    500: '#f97316', // Core CTA
    600: '#ea580c',
    700: '#c2410c',
  },
  status: {
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444',
    info: '#3b82f6',
  },
  fileTypes: {
    pdf: { color: '#ef4444', bg: '#fef2f2', label: 'PDF' },
    doc: { color: '#2563eb', bg: '#eff6ff', label: 'DOCX' },
    xls: { color: '#10b981', bg: '#ecfdf5', label: 'XLSX' },
    ppt: { color: '#ea580c', bg: '#fff7ed', label: 'PPTX' },
    img: { color: '#8b5cf6', bg: '#f5f3ff', label: 'IMG' },
    media: { color: '#ec4899', bg: '#fdf2f8', label: 'MEDIA' },
    zip: { color: '#64748b', bg: '#f8fafc', label: 'ZIP' },
    code: { color: '#0d9488', bg: '#f0fdfa', label: 'CODE' },
  },
} as const;

export const spacing = {
  xs: '4px',
  sm: '8px',
  md: '16px',
  lg: '24px',
  xl: '32px',
  '2xl': '48px',
  '3xl': '64px',
} as const;

export const radius = {
  xs: '4px',
  sm: '6px',
  md: '8px',
  lg: '12px',
  xl: '16px',
  full: '9999px',
} as const;

export const layout = {
  headerHeight: '64px',
  sidebarWidth: '260px',
  sidebarCollapsedWidth: '72px',
  inspectorWidth: '340px',
  tableRowHeight: '48px',
} as const;

export const breakpoints = {
  mobile: '768px',
  tablet: '1024px',
  desktop: '1440px',
} as const;
