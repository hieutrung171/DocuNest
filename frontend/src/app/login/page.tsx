'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { AuthLayout } from '@/components/auth/AuthLayout';

export default function LoginPage() {
  const router = useRouter();
  const { login, loginWithGoogle } = useAuth();
  const { t } = useLanguage();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);

  // Show Google OAuth redirect errors if any
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const err = params.get('error');
    if (err === 'google_not_configured') {
      setErrorMsg(t('auth.errGoogleNotConfigured'));
    } else if (err === 'google_auth_failed') {
      setErrorMsg(t('auth.errGoogleFailed'));
    } else if (err === 'account_locked') {
      setErrorMsg(t('auth.errAccountLocked'));
    }
  }, [t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanIdentifier = identifier.trim().replace(/^@+/, '').trim();
    if (!cleanIdentifier || !password.trim()) {
      setErrorMsg(t('auth.errEmptyLogin'));
      return;
    }

    try {
      setIsSubmitting(true);
      const loggedInUser = await login(cleanIdentifier, password);
      router.replace(loggedInUser.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(t('auth.errLoginFailed'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    try {
      setIsGoogleSubmitting(true);
      await loginWithGoogle();
    } catch {
      setErrorMsg(t('auth.errGoogleFailed'));
      setIsGoogleSubmitting(false);
    }
  };

  const forgotPasswordHref = identifier.includes('@')
    ? `/forgot-password?email=${encodeURIComponent(identifier.trim())}`
    : '/forgot-password';

  return (
    <AuthLayout activeTab="login" title={t('auth.loginTitle')}>
      <div className="space-y-5">
        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 leading-relaxed">
            {errorMsg}
          </div>
        )}

        {/* Email / Username & Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              {t('auth.identifierLabel')}
            </label>
            <input
              type="text"
              autoComplete="username"
              spellCheck={false}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t('auth.identifierPlaceholder')}
              className="h-11 w-full px-3.5 text-sm text-neutral-900 dark:text-neutral-100 bg-neutral-50/80 dark:bg-neutral-800/50 border border-neutral-200/90 dark:border-neutral-700/80 rounded-xl placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:bg-white dark:focus:bg-neutral-900 focus:border-neutral-900 dark:focus:border-neutral-300 focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-white/10 transition-all"
              autoFocus
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                {t('auth.password')}
              </label>
              <Link
                href={forgotPasswordHref}
                className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
              >
                {t('auth.forgotPassword')}
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full pl-3.5 pr-11 text-sm text-neutral-900 dark:text-neutral-100 bg-neutral-50/80 dark:bg-neutral-800/50 border border-neutral-200/90 dark:border-neutral-700/80 rounded-xl placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:bg-white dark:focus:bg-neutral-900 focus:border-neutral-900 dark:focus:border-neutral-300 focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-white/10 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer p-1 rounded-md transition-colors"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Primary Submit CTA */}
          <button
            type="submit"
            disabled={isSubmitting || isGoogleSubmitting}
            className="w-full h-11 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 text-sm font-medium transition-all active:scale-[0.99] flex items-center justify-center cursor-pointer disabled:opacity-50 mt-2"
          >
            {isSubmitting ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              t('auth.loginButton')
            )}
          </button>
        </form>

        {/* Thin Uppercase Divider */}
        <div className="relative flex items-center justify-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-neutral-200/80 dark:border-neutral-800" />
          </div>
          <span className="relative bg-white dark:bg-neutral-900 px-3 text-[11px] font-medium uppercase tracking-wider text-neutral-400 dark:text-neutral-500 select-none">
            {t('auth.orContinueWith')}
          </span>
        </div>

        {/* Google OAuth Button Below Divider */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isGoogleSubmitting || isSubmitting}
          className="w-full h-11 rounded-xl bg-white dark:bg-neutral-900/80 border border-neutral-200 dark:border-neutral-700/80 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-sm font-medium transition-all active:scale-[0.99] flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
        >
          {isGoogleSubmitting ? (
            <div className="w-4 h-4 border-2 border-neutral-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          )}
          <span>{t('auth.continueWithGoogle')}</span>
        </button>
      </div>
    </AuthLayout>
  );
}
