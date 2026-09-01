'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { reportClient, type ReportKind, type ReportPayload } from '@/lib/api/reports';
import { EmptyState, ErrorState, LoadingState, PageHeader, PermissionGate } from '@/components/ui/primitives';
import { DataTable, type Column } from '@/components/ui/data-table';
import { FilterBar } from '@/components/ui/filters';
import { useToast } from '@/components/ui/toast';

const BASIC: { id: ReportKind; label: string }[] = [
  { id: 'sales', label: 'Sales' },
  { id: 'orders', label: 'Orders' },
  { id: 'products', label: 'Products' },
  { id: 'customers', label: 'Customers' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'payments', label: 'Payments' },
];

const ADVANCED: { id: ReportKind; label: string }[] = [
  { id: 'refunds', label: 'Refunds' },
  { id: 'tax', label: 'Tax' },
];

function defaultRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 30);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

function money(value: unknown) {
  return `₹${Number(value ?? 0).toLocaleString('en-IN')}`;
}

export default function ReportsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const defaults = useMemo(() => defaultRange(), []);
  const [kind, setKind] = useState<ReportKind>('sales');
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [data, setData] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  async function load(nextKind = kind) {
    setLoading(true);
    setError(null);
    try {
      const res = await reportClient.get(nextKind, { from, to });
      setData(res.data);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Unable to load report');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onExport() {
    setExporting(true);
    try {
      const blob = await reportClient.export(kind, { from, to });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${kind}-report.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Export downloaded');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Export failed', 'error');
    } finally {
      setExporting(false);
    }
  }

  const columns = columnsFor(kind);

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Sales, orders, inventory, and customer performance for this business"
        actions={
          <PermissionGate permission="reports.export" can={can}>
            <button className="btn" type="button" disabled={exporting} onClick={() => void onExport()}>
              <Download size={16} /> {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
          </PermissionGate>
        }
      />
      <div className="report-tabs">
        {[...BASIC, ...ADVANCED].map((tab) => (
          <button
            key={tab.id}
            className={`btn ${kind === tab.id ? 'btn-primary' : ''}`}
            type="button"
            onClick={() => {
              setKind(tab.id);
              void load(tab.id);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <FilterBar>
        <label className="search">
          <span>From</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="search">
          <span>To</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button className="btn btn-primary" type="button" onClick={() => void load()}>
          Apply
        </button>
      </FilterBar>
      {loading ? <LoadingState label="Building report…" /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && data ? (
        <>
          <div className="grid-cards">
            {Object.entries(data.summary).map(([key, value]) => (
              <div className="card card-body stat" key={key}>
                <h3>{labelFor(key)}</h3>
                <strong>{isCountKey(key) ? value : money(value)}</strong>
              </div>
            ))}
          </div>
          {data.rows.length === 0 ? (
            <EmptyState title="No rows for this period" hint="Adjust the date range or choose another report." />
          ) : (
            <DataTable
              columns={columns}
              rows={data.rows.map((row, index) => ({ id: String(row.id ?? index), ...row }))}
            />
          )}
        </>
      ) : null}
    </div>
  );
}

function isCountKey(key: string) {
  return ['orders', 'products', 'newCustomers', 'rows', 'lowStock', 'payments', 'count'].includes(key);
}

function labelFor(key: string) {
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
}

function columnsFor(kind: ReportKind): Column<Record<string, unknown>>[] {
  if (kind === 'sales' || kind === 'tax') {
    return [
      { key: 'day', header: 'Day', render: (row: Record<string, unknown>) => formatDay(row.day) },
      ...(kind === 'sales'
        ? [{ key: 'orders', header: 'Orders' }]
        : [{ key: 'tax', header: 'Tax', render: (row: Record<string, unknown>) => money(row.tax) }]),
      { key: 'revenue', header: 'Revenue', render: (row: Record<string, unknown>) => money(row.revenue) },
    ];
  }
  if (kind === 'orders') {
    return [
      { key: 'status', header: 'Status' },
      { key: 'orders', header: 'Orders' },
      { key: 'revenue', header: 'Value', render: (row: Record<string, unknown>) => money(row.revenue) },
    ];
  }
  if (kind === 'products') {
    return [
      { key: 'name', header: 'Product' },
      { key: 'quantity', header: 'Qty' },
      { key: 'revenue', header: 'Revenue', render: (row: Record<string, unknown>) => money(row.revenue) },
    ];
  }
  if (kind === 'customers') {
    return [
      { key: 'name', header: 'Customer' },
      { key: 'email', header: 'Email' },
      { key: 'totalPurchases', header: 'Purchases', render: (row: Record<string, unknown>) => money(row.totalPurchases) },
    ];
  }
  if (kind === 'inventory') {
    return [
      { key: 'product', header: 'Product' },
      { key: 'sku', header: 'SKU' },
      { key: 'warehouse', header: 'Warehouse' },
      { key: 'quantity', header: 'Qty' },
      { key: 'low', header: 'Low', render: (row: Record<string, unknown>) => (row.low ? 'Yes' : 'No') },
    ];
  }
  if (kind === 'payments') {
    return [
      { key: 'status', header: 'Status' },
      { key: 'method', header: 'Method' },
      { key: 'count', header: 'Count' },
      { key: 'amount', header: 'Amount', render: (row: Record<string, unknown>) => money(row.amount) },
    ];
  }
  return [
    { key: 'orderNumber', header: 'Order' },
    { key: 'customer', header: 'Customer' },
    { key: 'total', header: 'Total', render: (row: Record<string, unknown>) => money(row.total) },
    { key: 'orderStatus', header: 'Status' },
  ];
}

function formatDay(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
}
