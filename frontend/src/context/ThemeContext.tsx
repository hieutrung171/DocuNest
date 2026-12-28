'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';
export type ThemePreference = ThemeMode | 'system';

interface ThemeContextType {
  /** Theme đang áp dụng thực tế (đã quy đổi từ "system") */
  theme: ThemeMode;
  /** Lựa chọn của người dùng: sáng / tối / theo hệ thống */
  themePreference: ThemePreference;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  setThemePreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'docunest_theme';

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', mode);
  document.documentElement.classList.toggle('dark', mode === 'dark');
}

function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themePreference, setPreferenceState] = useState<ThemePreference>('light');
  const [theme, setThemeState] = useState<ThemeMode>('light');

  // Khởi tạo từ localStorage (mặc định luôn là giao diện Sáng)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const pref: ThemePreference =
        saved === 'dark' || saved === 'light' || saved === 'system' ? saved : 'light';
      const resolved = pref === 'system' ? getSystemTheme() : pref;
      setPreferenceState(pref);
      setThemeState(resolved);
      applyThemeToDom(resolved);
    } catch {
      applyThemeToDom('light');
    }
  }, []);

  // Theo dõi thay đổi giao diện hệ điều hành khi đang ở chế độ "system"
  useEffect(() => {
    if (themePreference !== 'system' || typeof window === 'undefined') return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      const resolved: ThemeMode = mql.matches ? 'dark' : 'light';
      setThemeState(resolved);
      applyThemeToDom(resolved);
    };
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, [themePreference]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    const resolved = pref === 'system' ? getSystemTheme() : pref;
    setPreferenceState(pref);
    setThemeState(resolved);
    applyThemeToDom(resolved);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // Bỏ qua nếu localStorage bị khóa
    }
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode) => setThemePreference(mode),
    [setThemePreference]
  );

  const toggleTheme = useCallback(() => {
    setThemePreference(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setThemePreference]);

  return (
    <ThemeContext.Provider
      value={{ theme, themePreference, toggleTheme, setTheme, setThemePreference }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
