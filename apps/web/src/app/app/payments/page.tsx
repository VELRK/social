'use client';

import { useEffect, useState } from 'react';
import { Eye, Plus, Search } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { orderClient, paymentClient, type PaymentRow } from '@/lib/api/commerce';
import {
  EmptyState,
  ErrorState,
  IconTip,
  LoadingState,
  PageHeader,
  PermissionGate,
  StatusBadge,
} from '@/components/ui/primitives';
import { ConfirmModal, FormModal, ViewDrawer } from '@/components/ui/overlays';

export default function PaymentsPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<PaymentRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [refunding, setRefunding] = useState<PaymentRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ orderId: '', method: 'MANUAL', amount: '', note: '' });
  const [orders, setOrders] = useState<{ id: string; orderNumber: string }[]>([]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await paymentClient.list({
        page,
        pageSize: 20,
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load payments');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    orderClient
      .list({ page: 1, pageSize: 50 })
      .then((res) => setOrders(res.data.items.map((o) => ({ id: o.id, orderNumber: o.orderNumber }))))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  async function save() {
    setBusy(true);
    try {
      await paymentClient.create({
        orderId: form.orderId,
        method: form.method,
        amount: form.amount ? Number(form.amount) : undefined,
        note: form.note || undefined,
      });
      setCreating(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record payment');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Provider-independent payment records for this business"
        actions={
          <PermissionGate permission="payments.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm({ orderId: orders[0]?.id ?? '', method: 'MANUAL', amount: '', note: '' });
                setCreating(true);
              }}
            >
              <Plus size={16} /> Record payment
            </button>
          </PermissionGate>
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search provider reference or order"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
          />
        </label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="AUTHORIZED">Authorized</option>
          <option value="PAID">Paid</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
          <option value="PARTIALLY_REFUNDED">Partially refunded</option>
        </select>
        <button className="btn" type="button" onClick={() => void load()}>
          Search
        </button>
      </div>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No payments found" hint="Payments are created with orders or recorded manually." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Provider</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.order?.orderNumber ?? row.orderId}</td>
                  <td>{row.method}</td>
                  <td>₹{row.amount}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>{row.provider}</td>
                  <td>
                    <div className="row-actions">
                      <IconTip label="View">
                        <button className="btn btn-icon" type="button" onClick={() => setViewing(row)}>
                          <Eye size={16} />
                        </button>
                      </IconTip>
                      {row.status === 'PAID' || row.status === 'AUTHORIZED' ? (
                        <PermissionGate permission="payments.refund" can={can}>
                          <button className="btn" type="button" onClick={() => setRefunding(row)}>
                            Refund
                          </button>
                        </PermissionGate>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{total} payments</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </button>
              <button className="btn" type="button" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>
                Next
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {creating ? (
        <FormModal title="Record payment" onCancel={() => setCreating(false)} onSubmit={() => void save()} busy={busy}>
          <div className="form-grid">
            <div className="form-row">
              <label>Order</label>
              <select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} required>
                <option value="">Select order</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>Method</label>
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                <option value="MANUAL">Manual</option>
                <option value="COD">COD</option>
                <option value="ONLINE">Online</option>
              </select>
            </div>
            <div className="form-row">
              <label>Amount</label>
              <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Full remaining if empty" />
            </div>
            <div className="form-row">
              <label>Note</label>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title="Payment" onClose={() => setViewing(null)}>
          <p>
            {viewing.order?.orderNumber} · ₹{viewing.amount}
          </p>
          <p>
            <StatusBadge status={viewing.status} /> · {viewing.method} · {viewing.provider}
          </p>
          <p>{viewing.providerRef ?? 'No provider reference'}</p>
          <p>{viewing.note ?? ''}</p>
        </ViewDrawer>
      ) : null}

      {refunding ? (
        <ConfirmModal
          title="Refund payment"
          message={`Refund ₹${refunding.amount} for ${refunding.order?.orderNumber ?? 'this payment'}?`}
          confirmLabel="Refund"
          busy={busy}
          onCancel={() => setRefunding(null)}
          onConfirm={() => {
            setBusy(true);
            paymentClient
              .refund(refunding.id)
              .then(() => {
                setRefunding(null);
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        />
      ) : null}
    </div>
  );
}
