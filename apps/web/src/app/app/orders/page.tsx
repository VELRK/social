'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Download, Eye, Plus } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { orderClient, type OrderRow } from '@/lib/api/commerce';
import {
  EmptyState,
  ErrorState,
  IconTip,
  LoadingState,
  PageHeader,
  PermissionGate,
  StatusBadge,
} from '@/components/ui/primitives';
import { FilterBar, Pagination, SearchBar } from '@/components/ui/filters';
import { EditorModal } from '@/components/ui/overlays';
import { OrderCreateForm } from '@/components/commerce/order-create-form';

const STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'RETURN_REQUESTED',
  'RETURNED',
  'REFUNDED',
];

export default function OrdersPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await orderClient.list({
        page,
        pageSize: 20,
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  async function onExport() {
    try {
      const res = await orderClient.export();
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'orders.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    }
  }

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Sales, fulfillment, payment, and returns"
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            <PermissionGate permission="orders.export" can={can}>
              <button className="btn" type="button" onClick={() => void onExport()}>
                <Download size={16} /> Export
              </button>
            </PermissionGate>
            <PermissionGate permission="orders.create" can={can}>
              <button className="btn btn-primary" type="button" onClick={() => setCreating(true)}>
                <Plus size={16} /> Create order
              </button>
            </PermissionGate>
          </div>
        }
      />
      <FilterBar>
        <SearchBar
          placeholder="Search order number or customer"
          value={search}
          onChange={setSearch}
          onSubmit={() => void load()}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
        <button className="btn" type="button" onClick={() => void load()}>
          Search
        </button>
      </FilterBar>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No orders found" hint="Create an order or adjust filters." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.orderNumber}</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                      {new Date(row.createdAt).toLocaleString()}
                    </div>
                  </td>
                  <td>{row.customer?.name ?? '—'}</td>
                  <td>₹{row.total}</td>
                  <td>
                    <StatusBadge status={row.paymentStatus} />
                  </td>
                  <td>
                    <StatusBadge status={row.orderStatus} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <IconTip label="View">
                        <Link className="btn btn-icon" href={`/app/orders/${row.id}`}>
                          <Eye size={16} />
                        </Link>
                      </IconTip>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} total={total} onPageChange={setPage} label={`${total} orders`} />
        </div>
      ) : null}
      {creating ? (
        <EditorModal
          title="Create order"
          onClose={() => {
            setCreating(false);
            void load();
          }}
        >
          <OrderCreateForm
            compact
            onCreated={() => {
              setCreating(false);
              void load();
            }}
          />
        </EditorModal>
      ) : null}
    </div>
  );
}
