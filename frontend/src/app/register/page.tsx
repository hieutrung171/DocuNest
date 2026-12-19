'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { AuthLayout } from '@/components/auth/AuthLayout';

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const router = useRouter();
  const { register, loginWithGoogle } = useAuth();
  const { t } = useLanguage();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = name.trim();
    const cleanUsername = username.trim().replace(/^@+/, '').toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanUsername || !cleanEmail || !password.trim()) {
      setErrorMsg(t('auth.errEmptyRegister'));
      return;
    }

    if (!USERNAME_REGEX.test(cleanUsername)) {
      setErrorMsg(t('auth.errInvalidUsername'));
      return;
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg(t('auth.errInvalidEmail'));
      return;
    }

    if (password.length < 6) {
      setErrorMsg(t('auth.errShortPassword'));
      return;
    }

    try {
      setIsSubmitting(true);
      const newUser = await register(cleanName, cleanUsername, cleanEmail, password);
      router.replace(newUser.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(t('auth.errRegisterFailed'));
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
      setErrorMsg(t('auth.errGoogleRegisterFailed'));
      setIsGoogleSubmitting(false);
    }
  };

  return (
    <AuthLayout activeTab="register" title={t('auth.registerTitle')}>
      <div className="space-y-5">
        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 leading-relaxed">
            {errorMsg}
          </div>
        )}

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Row 1: Full Name + Username (2 columns) */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  {t('auth.fullName')}
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('auth.fullNamePlaceholder')}
                  className="h-11 w-full px-3.5 text-sm text-neutral-900 dark:text-neutral-100 bg-neutral-50/80 dark:bg-neutral-800/50 border border-neutral-200/90 dark:border-neutral-700/80 rounded-xl placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:bg-white dark:focus:bg-neutral-900 focus:border-neutral-900 dark:focus:border-neutral-300 focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-white/10 transition-all"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  {t('auth.username')}
                </label>
                <div className="h-11 w-full flex items-center rounded-xl bg-neutral-50/80 dark:bg-neutral-800/50 border border-neutral-200/90 dark:border-neutral-700/80 overflow-hidden transition-all focus-within:bg-white dark:focus-within:bg-neutral-900 focus-within:border-neutral-900 dark:focus-within:border-neutral-300 focus-within:ring-2 focus-within:ring-neutral-900/10 dark:focus-within:ring-white/10">
                  <span className="pl-3 pr-1 text-sm font-mono text-neutral-400 dark:text-neutral-500 select-none">
                    @
                  </span>
                  <input
                    type="text"
                    autoComplete="username"
                    spellCheck={false}
                    maxLength={24}
                    value={username}
                    onChange={(e) =>
                      setUsername(e.target.value.replace(/^@+/, '').toLowerCase())
                    }
                    placeholder={t('auth.usernamePlaceholder')}
                    className="flex-1 min-w-0 h-full pr-3 text-sm font-mono text-neutral-900 dark:text-neutral-100 bg-transparent placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 leading-snug">
              {t('auth.usernameRule')}
            </p>
          </div>

          {/* Row 2: Email */}
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              {t('auth.email')}
            </label>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              className="h-11 w-full px-3.5 text-sm text-neutral-900 dark:text-neutral-100 bg-neutral-50/80 dark:bg-neutral-800/50 border border-neutral-200/90 dark:border-neutral-700/80 rounded-xl placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:bg-white dark:focus:bg-neutral-900 focus:border-neutral-900 dark:focus:border-neutral-300 focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-white/10 transition-all"
            />
          </div>

          {/* Row 3: Password */}
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              {t('auth.password')}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth.passwordPlaceholder')}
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
              t('auth.registerButton')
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
