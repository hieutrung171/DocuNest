'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { User } from '@/types';
import { authApi } from '@/lib/api';

const USER_STUDY_ROUTE_PREFIXES = [
  '/dashboard',
  '/study',
  '/mock-exam',
  '/chat',
  '/notes',
  '/shared',
  '/summaries',
  '/documents',
];

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (identifier: string, pass: string) => Promise<User>;
  loginWithGoogle: () => Promise<boolean>;
  register: (name: string, username: string, email: string, pass: string) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateUserState: (updatedUser: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Lấy thông tin user hiện tại nếu có access_token
  const refreshUser = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('access_token');
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const userData = await authApi.getMe();
      setUser(userData);
    } catch {
      localStorage.removeItem('access_token');
      localStorage.removeItem('docunest_user');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Kiểm tra phiên đăng nhập khi component mount
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Strict role separation: keep admins inside /admin away from standard student study routes
  useEffect(() => {
    if (isLoading || !user || user.role !== 'admin' || !pathname) return;
    const isUserStudyRoute = USER_STUDY_ROUTE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    if (isUserStudyRoute) {
      router.replace('/admin');
    }
  }, [isLoading, user, pathname, router]);

  const login = async (identifier: string, pass: string): Promise<User> => {
    setIsLoading(true);
    try {
      const tokenRes = await authApi.login({ identifier, password: pass });
      localStorage.setItem('access_token', tokenRes.access_token);
      const userData = await authApi.getMe();
      setUser(userData);
      return userData;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (
    name: string,
    username: string,
    email: string,
    pass: string
  ): Promise<User> => {
    setIsLoading(true);
    try {
      // 1. Tạo tài khoản trong database
      await authApi.register({ name, username, email, password: pass });
      // 2. Tự động đăng nhập lấy token
      const tokenRes = await authApi.login({ identifier: email, password: pass });
      localStorage.setItem('access_token', tokenRes.access_token);
      const userData = await authApi.getMe();
      setUser(userData);
      return userData;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async (): Promise<boolean> => {
    if (typeof window !== 'undefined') {
      window.location.href = authApi.getGoogleLoginUrl();
    }
    return true;
  };

  const logout = () => {
    try {
      localStorage.removeItem('access_token');
      localStorage.removeItem('docunest_user');
    } catch {
      // Ignore
    }
    setUser(null);
    router.push('/login');
  };

  const updateUserState = useCallback((updatedUser: User) => {
    setUser(updatedUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        loginWithGoogle,
        register,
        logout,
        refreshUser,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
