/**
 * DocuNest - Next.js Font Configuration
 * Configures Google Fonts with zero-layout-shift and Next.js font variable optimization
 * 
 * Usage in app/layout.tsx:
 * 
 * import { fontSans, fontMono } from '@/design-system/fonts';
 * 
 * export default function RootLayout({ children }) {
 *   return (
 *     <html lang="vi" className={`${fontSans.variable} ${fontMono.variable}`}>
 *       <body>{children}</body>
 *     </html>
 *   );
 * }
 */

import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';

export const fontSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});
