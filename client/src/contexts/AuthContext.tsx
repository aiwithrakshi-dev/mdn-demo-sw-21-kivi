/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { Role } from '../../../shared/domain';

export interface KiviUser {
  userId: number;
  email: string;
  name: string;
  theme: 'dark' | 'light';
  platformRole: 'user' | 'platform_admin';
  orgId: number | null;
  orgName: string | null;
  role: Role;
  clientIds: number[] | null;
}

interface AuthContextValue {
  user: KiviUser | null;
  demoMode: boolean;
  loading: boolean;
  theme: 'dark' | 'light';
  selectedClientId: number | null;
  dateRangeDays: number;
  setSelectedClientId: (id: number | null) => void;
  setDateRangeDays: (days: number) => void;
  setTheme: (next: 'dark' | 'light') => void;
  toggleTheme: () => void;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<KiviUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<KiviUser | null>(null);
  const [demoMode, setDemoMode] = useState(true);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<'dark' | 'light'>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('kivi_theme') : null;
    return saved === 'light' ? 'light' : 'dark';
  });
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [dateRangeDays, setDateRangeDays] = useState<number>(30);

  const applyThemeClass = useCallback((t: 'dark' | 'light') => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(t);
    localStorage.setItem('kivi_theme', t);
  }, []);

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme, applyThemeClass]);

  const setTheme = useCallback(
    (next: 'dark' | 'light') => {
      setThemeState(next);
      applyThemeClass(next);
      if (user) {
        apiFetch('/api/v1/auth/theme', { method: 'PATCH', json: { theme: next } }).catch(() => {});
      }
    },
    [applyThemeClass, user],
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const refresh = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: KiviUser | null; demoMode: boolean }>('/api/v1/auth/me');
      setUser(data.user);
      setDemoMode(Boolean(data.demoMode));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{ user: KiviUser }>('/api/v1/auth/login', {
      method: 'POST',
      json: { email, password },
    });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    setUser(null);
    setSelectedClientId(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        demoMode,
        loading,
        theme,
        selectedClientId,
        dateRangeDays,
        setSelectedClientId,
        setDateRangeDays,
        setTheme,
        toggleTheme,
        refresh,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useKiviAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useKiviAuth must be used inside AuthProvider');
  return ctx;
}
