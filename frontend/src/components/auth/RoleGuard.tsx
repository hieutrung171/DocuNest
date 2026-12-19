'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/auth'];

const STUDENT_PREFIXES = [
  '/dashboard',
  '/shared',
  '/documents',
  '/summaries',
  '/quizzes',
  '/mock-exam',
  '/chat',
  '/study',
  '/notes',
  '/profile',
  '/settings',
];

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isAdminRoute(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function isStudentRoute(pathname: string): boolean {
  return STUDENT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export const RoleGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const onAdminRoute = isAdminRoute(pathname);
  const onStudentRoute = isStudentRoute(pathname);
  const onAuthRoute = isAuthRoute(pathname);

  const shouldBlockForRedirect =
    !isLoading &&
    ((onAdminRoute && (!user || user.role !== 'admin')) ||
      (onStudentRoute && (!user || user.role === 'admin')));

  useEffect(() => {
    if (isLoading) return;

    // 1. Admin routes: require authenticated admin
    if (onAdminRoute) {
      if (!user) {
        router.replace('/login');
        return;
      }
      if (user.role !== 'admin') {
        router.replace('/dashboard');
        return;
      }
    }

    // 2. Student workspace routes: require authenticated non-admin user
    if (onStudentRoute) {
      if (!user) {
        router.replace('/login');
        return;
      }
      if (user.role === 'admin') {
        router.replace('/admin');
      }
    }
  }, [isLoading, user, onAdminRoute, onStudentRoute, router]);

  // Avoid UI flash while verifying protected routes or redirecting between workspaces
  if (((onAdminRoute || onStudentRoute) && isLoading) || (!onAuthRoute && shouldBlockForRedirect)) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
};
