'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authClient } from '@/lib/api/auth';
import { getAccessToken, setAccessToken } from '@/lib/api/client';
import type { NavItem, Session } from '@/lib/api/types';

type AuthState = {
  session: Session | null;
  nav: NavItem[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  can: (permission: string) => boolean;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [nav, setNav] = useState<NavItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  async function refresh() {
    if (!getAccessToken()) {
      setSession(null);
      setNav([]);
      setLoading(false);
      if (pathname.startsWith('/app')) router.replace('/login');
      return;
    }
    try {
      const [me, navigation] = await Promise.all([authClient.me(), authClient.navigation()]);
      setSession(me.data);
      setNav(navigation.data);
      setError(null);
    } catch (err) {
      setSession(null);
      setError(err instanceof Error ? err.message : 'Session expired');
      setAccessToken(null);
      if (pathname.startsWith('/app')) router.replace('/login');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      nav,
      loading,
      error,
      refresh,
      can: (permission) => Boolean(session?.permissions.includes(permission)),
    }),
    [session, nav, loading, error],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
