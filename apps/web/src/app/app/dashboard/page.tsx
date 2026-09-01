'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Building2,
  Clock,
  IndianRupee,
  Leaf,
  Package,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  TriangleAlert,
  Users,
  Warehouse,
} from 'lucide-react';
import { dashboardClient } from '@/lib/api/resources';
import { useAuth } from '@/lib/auth/auth-context';
import { EmptyState, ErrorState, LoadingState, PermissionGate, StatusBadge } from '@/components/ui/primitives';
import { DataTable } from '@/components/ui/data-table';
import { DonutChart, SoftBarChart } from '@/components/ui/charts';

const PASTELS = ['mint', 'peach', 'butter', 'sky', 'lilac'] as const;
const DONUT_COLORS = ['#86d5b0', '#f4b183', '#f3d16a', '#8ec5f0', '#c4b5fd', '#e8a0b4'];

function localDay(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fillSalesSeries(raw: Array<{ day: string; revenue: number; orders: number }>) {
  const map = new Map(raw.map((row) => [row.day.slice(0, 10), row]));
  const points: Array<{ label: string; weekday: string; revenue: number; orders: number }> = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = localDay(d);
    const hit = map.get(key);
    points.push({
      label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      revenue: hit?.revenue ?? 0,
      orders: hit?.orders ?? 0,
    });
  }
  return points;
}

function greeting(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function cardIcon(key: string) {
  if (key === 'revenue') return IndianRupee;
  if (key === 'pendingOrders') return Clock;
  if (key === 'orders') return ShoppingBag;
  if (key === 'lowStock') return TriangleAlert;
  if (key === 'products') return Package;
  if (key === 'customers' || key === 'users') return Users;
  if (key === 'roles') return Shield;
  if (key === 'businesses' || key === 'activeBusinesses' || key === 'subscriptions') return Building2;
  return Warehouse;
}

function formatCardValue(key: string, value: number) {
  if (key === 'revenue') return `₹${Number(value).toLocaleString('en-IN')}`;
  return Number(value).toLocaleString('en-IN');
}

function deltaFor(key: string, series: Array<{ revenue: number; orders: number }>) {
  if (!series.length) return null;
  const field = key === 'revenue' ? 'revenue' : key === 'orders' || key === 'pendingOrders' ? 'orders' : null;
  if (!field) return null;
  const first = series[0][field];
  const last = series[series.length - 1][field];
  if (!first) return null;
  return ((last - first) / first) * 100;
}

export default function DashboardPage() {
  const { session, can } = useAuth();
  const [data, setData] = useState<Awaited<ReturnType<typeof dashboardClient.summary>>['data'] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<'7' | '14'>('7');

  useEffect(() => {
    dashboardClient
      .summary()
      .then((res) => setData(res.data))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const series = useMemo(
    () => (data?.kind === 'business' ? fillSalesSeries(data.salesSeries ?? []) : []),
    [data],
  );
  const weekBars = useMemo(() => {
    const slice = range === '7' ? series.slice(-7) : series;
    return slice.map((p) => ({
      label: range === '7' ? p.weekday : p.label,
      value: p.orders,
    }));
  }, [series, range]);

  const donutSlices = useMemo(() => {
    if (!data) return [];
    if (data.kind === 'business' && (data.orderStatus ?? []).length) {
      return data.orderStatus.map((row, i) => ({
        label: row.status.replaceAll('_', ' '),
        value: row.count,
        color: DONUT_COLORS[i % DONUT_COLORS.length],
      }));
    }
    if (data.kind === 'business' && data.topProducts.length) {
      return data.topProducts.slice(0, 5).map((row, i) => ({
        label: row.name,
        value: row.quantity,
        color: DONUT_COLORS[i % DONUT_COLORS.length],
      }));
    }
    return data.cards.slice(0, 5).map((card, i) => ({
      label: card.label,
      value: Math.max(0, Number(card.value) || 0),
      color: DONUT_COLORS[i % DONUT_COLORS.length],
    }));
  }, [data]);

  const firstName = session?.user.firstName?.trim() || 'there';
  const initials = `${session?.user.firstName?.[0] ?? 'U'}${session?.user.lastName?.[0] ?? ''}`.toUpperCase();
  const hour = new Date().getHours();

  const filteredOrders = useMemo(() => {
    const rows = data?.recentOrders ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.orderNumber.toLowerCase().includes(q) || row.customer.name.toLowerCase().includes(q),
    );
  }, [data, query]);

  if (loading) {
    return (
      <div className="dash-home">
        <LoadingState />
      </div>
    );
  }
  if (error) {
    return (
      <div className="dash-home">
        <ErrorState message={error} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="dash-home">
        <EmptyState title="No dashboard data" />
      </div>
    );
  }

  const ctaHref = data.kind === 'platform' ? '/app/tenants' : can('orders.create') ? '/app/orders/new' : '/app/inventory';
  const ctaLabel = data.kind === 'platform' ? 'View businesses' : can('orders.create') ? 'New order' : 'Open inventory';

  return (
    <div className="dash-home">
      <header className="dash-top">
        <h1>Dashboard</h1>
        <label className="dash-search">
          <Search size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search orders, customers..."
          />
        </label>
        <div className="dash-top-actions">
          {can('audit.view') ? (
            <Link className="dash-icon-btn" href="/app/audit" aria-label="Activity">
              <Bell size={18} />
              {data.recentAudit.length ? <span className="dash-badge">{data.recentAudit.length}</span> : null}
            </Link>
          ) : (
            <span className="dash-icon-btn" aria-hidden>
              <Bell size={18} />
            </span>
          )}
          <span className="dash-avatar" title={session?.user.email}>
            {initials}
          </span>
        </div>
      </header>

      <section className="dash-hero">
        <div className="dash-hero-art" aria-hidden>
          <span className="dash-blob dash-blob-a" />
          <span className="dash-blob dash-blob-b" />
          <Package size={72} strokeWidth={1.5} />
        </div>
        <div className="dash-hero-copy">
          <h2>
            {greeting(hour)}, {firstName}
          </h2>
          <p>
            {data.kind === 'platform'
              ? 'Here is how every business on the platform is doing today.'
              : 'Here is your stock, sales, and orders at a glance.'}
          </p>
          <Link className="dash-hero-cta" href={ctaHref}>
            <Plus size={16} />
            {ctaLabel}
          </Link>
        </div>
        <Leaf className="dash-hero-leaf" size={36} aria-hidden />
      </section>

      {data.cards.length ? (
        <div className="dash-metrics">
          {data.cards.slice(0, 4).map((card, i) => {
            const Icon = cardIcon(card.key);
            const delta = deltaFor(card.key, series);
            return (
              <article className={`dash-metric dash-metric--${PASTELS[i % PASTELS.length]}`} key={card.key}>
                <span className="dash-metric-icon">
                  <Icon size={20} />
                </span>
                <h3>{card.label}</h3>
                <strong>{formatCardValue(card.key, card.value)}</strong>
                {delta != null ? (
                  <span className={`stat-delta ${delta >= 0 ? 'up' : 'down'}`}>
                    {delta >= 0 ? '+' : ''}
                    {delta.toFixed(1)}% vs 14d
                  </span>
                ) : (
                  <span className="dash-metric-hint">Live for this business</span>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No widgets available" hint="Your role does not include dashboard metrics." />
      )}

      {data.cards.length > 4 ? (
        <div className="dash-metrics dash-metrics-rest">
          {data.cards.slice(4).map((card, i) => {
            const Icon = cardIcon(card.key);
            return (
              <article className={`dash-metric dash-metric--${PASTELS[(i + 1) % PASTELS.length]}`} key={card.key}>
                <span className="dash-metric-icon">
                  <Icon size={20} />
                </span>
                <h3>{card.label}</h3>
                <strong>{formatCardValue(card.key, card.value)}</strong>
              </article>
            );
          })}
        </div>
      ) : null}

      <div className="dash-charts">
        <section className="dash-panel">
          <div className="dash-panel-head">
            <h3>{data.kind === 'business' ? 'Sales volume' : 'Overview'}</h3>
            {data.kind === 'business' ? (
              <select value={range} onChange={(e) => setRange(e.target.value as '7' | '14')} aria-label="Chart range">
                <option value="7">This week</option>
                <option value="14">Last 14 days</option>
              </select>
            ) : null}
          </div>
          {weekBars.every((b) => b.value === 0) ? (
            <p className="muted">No order volume in this range yet.</p>
          ) : (
            <SoftBarChart bars={weekBars} />
          )}
        </section>
        <section className="dash-panel">
          <div className="dash-panel-head">
            <h3>{data.kind === 'business' ? 'Orders by status' : 'Mix'}</h3>
          </div>
          <DonutChart slices={donutSlices} />
        </section>
      </div>

      {data.kind === 'business' ? (
        <div className="dash-charts">
          <section className="dash-panel">
            <div className="dash-panel-head">
              <h3>Recent orders</h3>
              <PermissionGate permission="orders.view" can={can}>
                <Link className="dash-text-link" href="/app/orders">
                  View all
                </Link>
              </PermissionGate>
            </div>
            {filteredOrders.length === 0 ? (
              <p className="muted">No matching orders.</p>
            ) : (
              <DataTable
                bare
                columns={[
                  {
                    key: 'orderNumber',
                    header: 'Order',
                    render: (row) => <Link href={`/app/orders/${row.id}`}>{row.orderNumber}</Link>,
                  },
                  { key: 'customer', header: 'Customer', render: (row) => row.customer.name },
                  {
                    key: 'total',
                    header: 'Total',
                    render: (row) => `₹${Number(row.total).toLocaleString('en-IN')}`,
                  },
                  {
                    key: 'orderStatus',
                    header: 'Status',
                    render: (row) => <StatusBadge status={row.orderStatus} />,
                  },
                ]}
                rows={filteredOrders}
              />
            )}
          </section>
          <section className="dash-panel">
            <div className="dash-panel-head">
              <h3>Top products</h3>
              <PermissionGate permission="products.view" can={can}>
                <Link className="dash-text-link" href="/app/products">
                  Catalog
                </Link>
              </PermissionGate>
            </div>
            {data.topProducts.length === 0 ? (
              <p className="muted">No product sales yet.</p>
            ) : (
              <DataTable
                bare
                columns={[
                  { key: 'name', header: 'Product' },
                  { key: 'quantity', header: 'Qty' },
                  {
                    key: 'revenue',
                    header: 'Revenue',
                    render: (row) => `₹${Number(row.revenue).toLocaleString('en-IN')}`,
                  },
                ]}
                rows={data.topProducts.map((row) => ({ id: row.productId, ...row }))}
              />
            )}
          </section>
        </div>
      ) : (
        <section className="dash-panel">
          <div className="dash-panel-head">
            <h3>Recent activity</h3>
          </div>
          {data.recentAudit.length === 0 ? (
            <p className="muted">No audit events yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Module</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentAudit.map((row) => (
                    <tr key={String(row.id)}>
                      <td>{String(row.action)}</td>
                      <td>{String(row.module ?? '—')}</td>
                      <td>{new Date(String(row.createdAt)).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
