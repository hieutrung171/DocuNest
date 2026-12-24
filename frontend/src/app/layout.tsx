import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { CursorEffect } from '@/components/CursorEffect';

export const metadata: Metadata = {
  title: 'DocuNest — Quản lý tài liệu & Ôn tập học phần',
  description: 'Nền tảng tổ chức tài liệu học tập, tóm tắt bài giảng và trắc nghiệm AI thông minh.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className="min-h-screen bg-canvas text-text-primary antialiased font-sans">
        <ThemeProvider>
          <LanguageProvider>
            <ToastProvider>
              <AuthProvider>
                <RoleGuard>{children}</RoleGuard>
                <CursorEffect />
              </AuthProvider>
            </ToastProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
