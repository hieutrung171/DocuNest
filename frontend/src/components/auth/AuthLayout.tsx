'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Sun, Moon, X } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';
import { LanguageToggle } from '@/components/common/LanguageToggle';

interface AuthLayoutProps {
  activeTab: 'register' | 'login';
  title: string;
  children: React.ReactNode;
}

const NOISE_SVG_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

export const AuthLayout: React.FC<AuthLayoutProps> = ({ activeTab, title, children }) => {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const parallaxRef = useRef<HTMLDivElement | null>(null);

  // Subtle GPU-composited cursor parallax on desktop (respects prefers-reduced-motion)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const coarsePointer = window.matchMedia('(pointer: coarse)');
    if (reducedMotion.matches || coarsePointer.matches) return;

    const handleMouseMove = (e: MouseEvent) => {
      const el = parallaxRef.current;
      if (!el) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      const tx = (-nx * 16).toFixed(2);
      const ty = (-ny * 14).toFixed(2);
      el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    };

    const handleMouseLeave = () => {
      const el = parallaxRef.current;
      if (!el) return;
      el.style.transform = 'translate3d(0px, 0px, 0)';
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <div className="min-h-screen w-full relative isolate overflow-hidden text-neutral-900 dark:text-neutral-100 flex flex-col">
      {/* Animated Liquid Aurora Mesh Background */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-[#F8F9FA] dark:bg-[#0B0D10]"
      >
        {/* Parallax Wrapper (separate layer from CSS keyframe transforms) */}
        <div
          ref={parallaxRef}
          className="absolute -inset-8 will-change-transform transition-transform duration-700 ease-out"
        >
          {/* Blob 1: Warm Peach (Light) / Warm Deep Amber (Dark) — 18s */}
          <div className="auth-aurora-blob-1 absolute -top-[12%] left-[4%] w-[46vw] h-[46vw] min-w-[340px] min-h-[340px] max-w-[660px] max-h-[660px] rounded-full bg-[#FDBA74] dark:bg-[#B45309] opacity-[0.42] dark:opacity-[0.24] blur-[120px]" />

          {/* Blob 2: Soft Mint/Teal (Light) / Deep Teal (Dark) — 24s */}
          <div className="auth-aurora-blob-2 absolute top-[6%] -right-[6%] w-[48vw] h-[48vw] min-w-[360px] min-h-[360px] max-w-[700px] max-h-[700px] rounded-full bg-[#5EEAD4] dark:bg-[#0F766E] opacity-[0.38] dark:opacity-[0.28] blur-[130px]" />

          {/* Blob 3: Ice Sky Blue (Light) / Deep Indigo (Dark) — 30s */}
          <div className="auth-aurora-blob-3 absolute -bottom-[16%] left-[22%] w-[52vw] h-[46vw] min-w-[380px] min-h-[340px] max-w-[740px] max-h-[640px] rounded-full bg-[#93C5FD] dark:bg-[#3730A3] opacity-[0.42] dark:opacity-[0.26] blur-[140px]" />

          {/* Blob 4: Soft Cream Yellow (Light) / Warm Bronze (Dark) — 22s */}
          <div className="auth-aurora-blob-4 absolute top-[38%] left-[12%] w-[36vw] h-[36vw] min-w-[280px] min-h-[280px] max-w-[540px] max-h-[540px] rounded-full bg-[#FDE68A] dark:bg-[#92400E] opacity-[0.45] dark:opacity-[0.22] blur-[110px]" />
        </div>

        {/* Ultra-Fine Fractal Noise / Grain Overlay (prevents color banding) */}
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.035] mix-blend-overlay"
          style={{
            backgroundImage: NOISE_SVG_DATA_URI,
            backgroundRepeat: 'repeat',
            backgroundSize: '200px 200px',
          }}
        />
      </div>

      {/* Top Bar: Logo (Left) + Language & Theme Controls (Right) */}
      <header className="relative z-10 w-full px-5 sm:px-8 pt-5 sm:pt-6 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center shrink-0">
          <DocuNestLogo variant="full" size="sm" />
        </Link>

        <div className="flex items-center gap-1.5">
          <LanguageToggle />
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
            aria-label={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
            className="h-8 w-8 rounded-full border border-neutral-200/80 dark:border-neutral-800 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-md flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      {/* Centered Floating Auth Card (Unchanged) */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-10">
        <div className="w-full max-w-[440px] bg-white/95 dark:bg-neutral-900/90 backdrop-blur-xl rounded-[24px] border border-neutral-200/80 dark:border-white/[0.08] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.08)] dark:shadow-[0_24px_64px_-16px_rgba(0,0,0,0.65)] p-7 sm:p-8">
          {/* Card Header Row: Segmented Pill Switcher + Close Button */}
          <div className="flex items-center justify-between gap-3 mb-6">
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="inline-flex items-center bg-neutral-100 dark:bg-neutral-800/90 p-1 rounded-full"
            >
              <Link
                href="/register"
                role="tab"
                aria-selected={activeTab === 'register'}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium transition-all ${
                  activeTab === 'register'
                    ? 'bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-50 shadow-sm'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                {t('auth.registerNow')}
              </Link>
              <Link
                href="/login"
                role="tab"
                aria-selected={activeTab === 'login'}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium transition-all ${
                  activeTab === 'login'
                    ? 'bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-50 shadow-sm'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                {t('auth.loginNow')}
              </Link>
            </div>

            <Link
              href="/"
              title={t('auth.closeToHome')}
              aria-label={t('auth.closeToHome')}
              className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 flex items-center justify-center transition-colors shrink-0"
            >
              <X size={15} strokeWidth={2.2} />
            </Link>
          </div>

          {/* Crisp Form Title */}
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50 mb-6">
            {title}
          </h1>

          {/* Form Body */}
          {children}

          {/* Bottom Legal Notice Inside Card */}
          <p className="mt-6 text-xs text-neutral-400 dark:text-neutral-500 text-center leading-relaxed">
            {t('auth.termsNotice')}
          </p>
        </div>
      </main>
    </div>
  );
};
