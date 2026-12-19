'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/lib/api';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';

export default function GoogleCallbackPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const finishLogin = async () => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token');
      const err = params.get('error');

      if (err || !token) {
        if (active) {
          setErrorMsg('Đăng nhập với Google không thành công hoặc đã bị hủy.');
        }
        return;
      }

      try {
        localStorage.setItem('access_token', token);
        await refreshUser();
        const me = await authApi.getMe();
        if (active) {
          router.replace(me.role === 'admin' ? '/admin' : '/dashboard');
        }
      } catch {
        localStorage.removeItem('access_token');
        if (active) {
          setErrorMsg('Không thể xác thực phiên đăng nhập Google. Vui lòng thử lại.');
        }
      }
    };

    void finishLogin();
    return () => {
      active = false;
    };
  }, [refreshUser, router]);

  return (
    <div className="min-h-screen w-full bg-white flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-[360px] text-center space-y-5">
        <div className="flex justify-center">
          <DocuNestLogo variant="full" size="md" />
        </div>

        {errorMsg ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200/80 text-xs text-red-600 flex items-center justify-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Link
              href="/login"
              className="h-10 w-full rounded-md bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-medium inline-flex items-center justify-center transition-colors"
            >
              Quay lại đăng nhập
            </Link>
          </div>
        ) : (
          <div className="space-y-3 py-4">
            <div className="w-6 h-6 border-2 border-[#0D9488] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-neutral-600">
              Đang hoàn tất đăng nhập với Google...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
