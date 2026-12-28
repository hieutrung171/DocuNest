'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ArrowLeft, CheckCircle2, Mail, KeyRound, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { authApi } from '@/lib/api';

type ResetStep = 'email' | 'verify' | 'done';

const INPUT_CLASS =
  'h-11 w-full px-3.5 text-sm text-neutral-900 dark:text-neutral-100 bg-neutral-50/80 dark:bg-neutral-800/50 border border-neutral-200/90 dark:border-neutral-700/80 rounded-xl placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:bg-white dark:focus:bg-neutral-900 focus:border-neutral-900 dark:focus:border-neutral-300 focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-white/10 transition-all';

const PRIMARY_BTN_CLASS =
  'w-full h-11 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 text-sm font-medium transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { t, lang } = useLanguage();

  const [step, setStep] = useState<ResetStep>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-fill email if navigated from /login?email=...
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const emailParam = params.get('email');
    if (emailParam) {
      setEmail(emailParam);
    }
  }, []);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg(
        lang === 'en'
          ? 'Please enter a valid email address.'
          : 'Vui lòng nhập địa chỉ email hợp lệ.'
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await authApi.forgotPassword(trimmedEmail);
      setInfoMsg(res.message);
      setDevOtp(res.dev_otp ?? null);
      setStep('verify');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Could not send reset request. Please try again.'
            : 'Không thể gửi yêu cầu đặt lại mật khẩu. Vui lòng thử lại.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMsg(
        lang === 'en'
          ? 'Verification code must be exactly 6 digits.'
          : 'Mã xác nhận phải gồm đúng 6 chữ số.'
      );
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg(
        lang === 'en'
          ? 'New password must be at least 6 characters.'
          : 'Mật khẩu mới cần có tối thiểu 6 ký tự.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(
        lang === 'en'
          ? 'Password confirmation does not match.'
          : 'Mật khẩu xác nhận không khớp.'
      );
      return;
    }

    try {
      setIsSubmitting(true);
      await authApi.resetPassword({
        email: email.trim(),
        otp: otp.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setStep('done');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Password reset failed. Please check your code.'
            : 'Đặt lại mật khẩu thất bại. Vui lòng kiểm tra lại mã xác nhận.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const cardTitle =
    step === 'email'
      ? t('auth.forgotTitle')
      : step === 'verify'
        ? lang === 'en'
          ? 'Reset your password'
          : 'Đặt lại mật khẩu'
        : lang === 'en'
          ? 'Password updated'
          : 'Đặt lại mật khẩu thành công';

  return (
    <AuthLayout activeTab="login" title={cardTitle}>
      {step === 'email' && (
        <div className="space-y-4">
          <p className="-mt-3 text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {t('auth.forgotSubtitle')}
          </p>

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-50/90 dark:bg-red-500/10 border border-red-200/80 dark:border-red-500/20 text-xs text-red-600 dark:text-red-400 leading-relaxed">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 pointer-events-none"
                />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sinhvien@edu.vn"
                  className={`${INPUT_CLASS} pl-10`}
                  autoFocus
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={PRIMARY_BTN_CLASS}
            >
              {isSubmitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <span>
                  {lang === 'en' ? 'Send verification code' : 'Gửi mã xác nhận'}
                </span>
              )}
            </button>
          </form>

          <div className="pt-2 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
            >
              <ArrowLeft size={13} />
              <span>{lang === 'en' ? 'Back to sign in' : 'Quay lại đăng nhập'}</span>
            </Link>
          </div>
        </div>
      )}

      {step === 'verify' && (
        <div className="space-y-4">
          <p className="-mt-3 text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {lang === 'en' ? (
              <>
                Enter the 6-digit code sent to{' '}
                <strong className="font-medium text-neutral-900 dark:text-neutral-100">
                  {email}
                </strong>{' '}
                and choose a new password.
              </>
            ) : (
              <>
                Nhập mã 6 chữ số dành cho{' '}
                <strong className="font-medium text-neutral-900 dark:text-neutral-100">
                  {email}
                </strong>{' '}
                và tạo mật khẩu mới.
              </>
            )}
          </p>

          {infoMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-sky-50/90 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/20 text-xs text-sky-700 dark:text-sky-300 leading-relaxed space-y-1">
              <div>{infoMsg}</div>
              {devOtp && (
                <div className="pt-1 font-mono text-neutral-900 dark:text-neutral-100">
                  {lang === 'en' ? 'Local OTP:' : 'Mã xác nhận cục bộ:'}{' '}
                  <button
                    type="button"
                    onClick={() => setOtp(devOtp)}
                    className="font-bold underline underline-offset-2 cursor-pointer text-sky-600 dark:text-sky-400"
                    title={lang === 'en' ? 'Click to fill OTP' : 'Nhấn để điền nhanh mã OTP'}
                  >
                    {devOtp}
                  </button>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-50/90 dark:bg-red-500/10 border border-red-200/80 dark:border-red-500/20 text-xs text-red-600 dark:text-red-400 leading-relaxed">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleResetPassword} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                {lang === 'en' ? 'Verification code (6 digits)' : 'Mã xác nhận (6 chữ số)'}
              </label>
              <div className="relative">
                <KeyRound
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 pointer-events-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className={`${INPUT_CLASS} pl-10 font-mono tracking-[0.28em] tabular-nums`}
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                {lang === 'en' ? 'New password' : 'Mật khẩu mới'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={lang === 'en' ? 'At least 6 characters' : 'Tối thiểu 6 ký tự'}
                  className={`${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer p-0.5 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                {lang === 'en' ? 'Confirm new password' : 'Xác nhận mật khẩu mới'}
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={lang === 'en' ? 'Re-enter new password' : 'Nhập lại mật khẩu mới'}
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={PRIMARY_BTN_CLASS}
            >
              {isSubmitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <span>{lang === 'en' ? 'Reset password' : 'Đặt lại mật khẩu'}</span>
              )}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 pt-1">
            <button
              type="button"
              onClick={() => {
                setStep('email');
                setErrorMsg(null);
              }}
              className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer"
            >
              {lang === 'en' ? 'Use another email' : 'Đổi email khác'}
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={(e) => void handleRequestOtp(e as unknown as React.FormEvent)}
              className="font-medium text-neutral-900 dark:text-neutral-100 hover:underline underline-offset-4 cursor-pointer disabled:opacity-50"
            >
              {lang === 'en' ? 'Resend code' : 'Gửi lại mã'}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="space-y-5 text-center pt-1">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 size={24} />
          </div>

          <p className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {lang === 'en'
              ? 'Your password has been updated. You can sign in now.'
              : 'Mật khẩu của bạn đã được cập nhật. Bạn có thể đăng nhập lại ngay bây giờ.'}
          </p>

          <button
            type="button"
            onClick={() => router.push('/login')}
            className={PRIMARY_BTN_CLASS}
          >
            {lang === 'en' ? 'Sign in now' : 'Đăng nhập ngay'}
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
