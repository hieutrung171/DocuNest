'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';
import { LanguageToggle } from '@/components/common/LanguageToggle';
import { useLanguage } from '@/contexts/LanguageContext';
import { authApi } from '@/lib/api';

type ResetStep = 'email' | 'verify' | 'done';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { t } = useLanguage();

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
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ.');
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
      setErrorMsg('Mã xác nhận phải gồm đúng 6 chữ số.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới cần có tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.');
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
          : 'Đặt lại mật khẩu thất bại. Vui lòng kiểm tra lại mã xác nhận.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white flex flex-col justify-between py-12 px-6">
      {/* Top Brand Logo & Language Toggle */}
      <div className="w-full max-w-[360px] mx-auto flex items-center justify-between gap-2">
        <Link href="/" className="inline-flex items-center group">
          <DocuNestLogo variant="full" size="md" />
        </Link>
        <LanguageToggle variant="light" />
      </div>

      {/* Main Content */}
      <main className="w-full max-w-[360px] mx-auto my-auto space-y-6">
        {step === 'email' && (
          <>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                {t('auth.forgotTitle')}
              </h1>
              <p className="text-sm text-neutral-500 leading-relaxed">
                {t('auth.forgotSubtitle')}
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200/80 text-xs text-red-600 leading-relaxed">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sinhvien@edu.vn"
                  className="h-10 w-full px-3 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] transition-colors"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 w-full rounded-md bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-medium transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50 active:scale-[0.99]"
              >
                {isSubmitting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  'Gửi mã xác nhận'
                )}
              </button>
            </form>

            <p className="text-center text-xs text-neutral-500 pt-1">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 font-medium text-neutral-700 hover:text-neutral-900 transition-colors"
              >
                <ArrowLeft size={13} />
                <span>Quay lại đăng nhập</span>
              </Link>
            </p>
          </>
        )}

        {step === 'verify' && (
          <>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                Đặt lại mật khẩu
              </h1>
              <p className="text-sm text-neutral-500 leading-relaxed">
                Nhập mã 6 chữ số dành cho <strong className="font-medium text-neutral-800">{email}</strong> và tạo mật khẩu mới.
              </p>
            </div>

            {infoMsg && (
              <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200/80 text-xs text-emerald-700 leading-relaxed space-y-1">
                <div>{infoMsg}</div>
                {devOtp && (
                  <div className="pt-1 font-mono text-neutral-900">
                    Mã xác nhận cục bộ:{' '}
                    <button
                      type="button"
                      onClick={() => setOtp(devOtp)}
                      className="font-bold underline underline-offset-2 cursor-pointer text-[#0D9488]"
                      title="Nhấn để điền nhanh mã OTP"
                    >
                      {devOtp}
                    </button>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200/80 text-xs text-red-600 leading-relaxed">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Mã xác nhận (6 chữ số)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="h-10 w-full px-3 text-sm font-mono tracking-[0.25em] text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] transition-colors"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Mật khẩu mới
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="h-10 w-full pl-3 pr-10 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer p-0.5"
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Xác nhận mật khẩu mới
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  className="h-10 w-full px-3 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 w-full rounded-md bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-medium transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50 active:scale-[0.99]"
              >
                {isSubmitting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  'Đặt lại mật khẩu'
                )}
              </button>
            </form>

            <div className="flex items-center justify-between text-xs text-neutral-500 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setErrorMsg(null);
                }}
                className="hover:text-neutral-900 transition-colors cursor-pointer"
              >
                Đổi email khác
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={(e) => void handleRequestOtp(e as unknown as React.FormEvent)}
                className="font-medium text-neutral-900 hover:underline underline-offset-4 cursor-pointer disabled:opacity-50"
              >
                Gửi lại mã
              </button>
            </div>
          </>
        )}

        {step === 'done' && (
          <div className="space-y-5 text-center">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={22} />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl font-semibold tracking-tight text-neutral-900">
                Đặt lại mật khẩu thành công
              </h1>
              <p className="text-sm text-neutral-500 leading-relaxed">
                Mật khẩu của bạn đã được cập nhật. Bạn có thể đăng nhập lại ngay bây giờ.
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push('/login')}
              className="h-10 w-full rounded-md bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-medium transition-colors flex items-center justify-center cursor-pointer"
            >
              Đăng nhập ngay
            </button>
          </div>
        )}
      </main>

      {/* Bottom Legal Note */}
      <footer className="w-full max-w-[360px] mx-auto text-center text-[11px] text-neutral-400">
        Bằng việc tiếp tục, bạn đồng ý với Điều khoản dịch vụ và Chính sách bảo mật của DocuNest.
      </footer>
    </div>
  );
}
