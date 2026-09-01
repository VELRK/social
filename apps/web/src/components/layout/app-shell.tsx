'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut, Menu, Store } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { authClient } from '@/lib/api/auth';
import { setAccessToken } from '@/lib/api/client';
import type { NavItem } from '@/lib/api/types';
import { ModuleIcon } from '@/components/ui/module-icon';
import { LoadingState } from '../ui/primitives';

const GROUPS: Array<{ label: string; codes: string[] }> = [
  { label: 'Overview', codes: ['dashboard', 'onboarding'] },
  { label: 'Catalog', codes: ['products', 'categories', 'brands', 'attributes', 'inventory'] },
  { label: 'Sales operations', codes: ['customers', 'orders', 'payments', 'shipping'] },
  { label: 'Marketing', codes: ['whatsapp', 'coupons', 'offers', 'reviews'] },
  { label: 'Insights', codes: ['reports', 'audit'] },
  { label: 'Workspace', codes: ['users', 'roles', 'permissions', 'modules', 'settings'] },
  { label: 'Billing', codes: ['plans', 'subscriptions', 'billing', 'feature_flags'] },
  { label: 'Platform', codes: ['tenants'] },
];

function isActive(pathname: string, route?: string | null) {
  if (!route) return false;
  return pathname === route || pathname.startsWith(`${route}/`);
}

function groupNav(nav: NavItem[]) {
  const used = new Set<string>();
  const grouped = GROUPS.map((group) => ({
    label: group.label,
    items: nav.filter((item) => group.codes.includes(item.code)),
  })).filter((group) => {
    group.items.forEach((item) => used.add(item.id));
    return group.items.length > 0;
  });
  const leftover = nav.filter((item) => !used.has(item.id));
  if (leftover.length) grouped.push({ label: 'More', items: leftover });
  return grouped;
}

function initials(firstName?: string, lastName?: string, email?: string) {
  const a = (firstName?.[0] || email?.[0] || 'U').toUpperCase();
  const b = (lastName?.[0] || '').toUpperCase();
  return `${a}${b}`;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { session, nav, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => groupNav(nav), [nav]);

  if (loading) return <LoadingState label="Loading workspace…" />;
  if (!session) return null;

  async function logout() {
    await authClient.logout().catch(() => undefined);
    setAccessToken(null);
    router.replace('/login');
  }

  async function onSwitch(tenantId: string) {
    const res = await authClient.switchTenant(tenantId);
    setAccessToken(res.data.tokens.accessToken);
    window.location.href = '/app/dashboard';
  }

  return (
    <div className="app-shell">
      {open ? (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark">
            <Store size={18} />
          </span>
          Ecomm
        </div>
        <nav className="sidebar-nav">
          {groups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => (
                <div key={item.id}>
                  <Link
                    href={item.route ?? '#'}
                    className={`nav-item ${isActive(pathname, item.route) ? 'active' : ''}`}
                    onClick={() => setOpen(false)}
                  >
                    <ModuleIcon name={item.icon} />
                    {item.name}
                  </Link>
                  {item.children?.length ? (
                    <div className="nav-children">
                      {item.children.map((child) => (
                        <Link
                          key={child.id}
                          href={child.route ?? '#'}
                          className={`nav-child ${isActive(pathname, child.route) ? 'active' : ''}`}
                          onClick={() => setOpen(false)}
                        >
                          <ModuleIcon name={child.icon} size={16} />
                          {child.name}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-user">
          <div className="avatar">
            {initials(session.user.firstName, session.user.lastName, session.user.email)}
          </div>
          <div className="meta">
            <strong>
              {session.user.firstName} {session.user.lastName}
            </strong>
            <span>{session.tenant.name}</span>
          </div>
          <button className="btn btn-icon btn-ghost" type="button" onClick={() => void logout()} title="Log out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="header">
          <div className="header-left">
            <button className="btn btn-icon mobile-toggle" type="button" onClick={() => setOpen((v) => !v)}>
              <Menu size={18} />
            </button>
            <strong>{session.tenant.name}</strong>
          </div>
          <div className="header-right">
            {session.memberships.length > 1 ? (
              <select value={session.tenant.id} onChange={(e) => void onSwitch(e.target.value)}>
                {session.memberships.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            ) : null}
            <div className="avatar" title={`${session.user.firstName} ${session.user.lastName}`}>
              {initials(session.user.firstName, session.user.lastName, session.user.email)}
            </div>
          </div>
        </header>
        <div className="content">{children}</div>
      </div>
    </div>
  );
}

export function useCan() {
  return useAuth().can;
}
