'use client';

import { useEffect, useState } from 'react';
import { Copy, Link2, Plus, Trash2 } from 'lucide-react';
import { paymentLinkClient, type PaymentLinkRow } from '@/lib/api/catalog';
import { EmptyState, IconTip, PermissionGate, StatusBadge } from '@/components/ui/primitives';
import { ConfirmModal } from '@/components/ui/overlays';
import { useAuth } from '@/lib/auth/auth-context';

export function ProductPaymentLinks({
  productId,
  defaultAmount,
  onError,
}: {
  productId?: string;
  defaultAmount?: string;
  onError: (message: string | null) => void;
}) {
  const { can } = useAuth();
  const [rows, setRows] = useState<PaymentLinkRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<PaymentLinkRow | null>(null);
  const [form, setForm] = useState({ title: '', amount: defaultAmount ?? '', provider: 'MANUAL' });

  async function load() {
    if (!productId) return;
    try {
      const res = await paymentLinkClient.list(productId);
      setRows(res.data);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load payment links');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  if (!productId) {
    return (
      <section className="card card-body">
        <h3 style={{ marginTop: 0 }}>Payment link</h3>
        <p className="muted">Save the product first, then create a shareable payment link.</p>
      </section>
    );
  }

  async function create() {
    if (!productId) return;
    setBusy(true);
    onError(null);
    try {
      await paymentLinkClient.create(productId, {
        title: form.title || undefined,
        amount: form.amount ? Number(form.amount) : undefined,
        provider: form.provider,
      });
      setForm({ title: '', amount: defaultAmount ?? '', provider: 'MANUAL' });
      await load();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not create payment link');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-body">
      <h3 style={{ marginTop: 0 }}>Payment link</h3>
      <p className="muted">Create a checkout URL for this product. Manual links can be marked paid on the public page.</p>
      <PermissionGate permission="products.update" can={can}>
        <div className="form-grid two" style={{ marginBottom: 16 }}>
          <div className="form-row">
            <label>Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Optional"
            />
          </div>
          <div className="form-row">
            <label>Amount</label>
            <input
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder={defaultAmount || 'From price'}
            />
          </div>
          <div className="form-row">
            <label>Provider</label>
            <select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
              <option value="MANUAL">Manual / mark paid</option>
              <option value="RAZORPAY">Razorpay (stub)</option>
              <option value="STRIPE">Stripe (stub)</option>
              <option value="COD">Cash on delivery</option>
            </select>
          </div>
          <div className="form-row" style={{ alignSelf: 'end' }}>
            <button className="btn btn-primary" type="button" onClick={() => void create()} disabled={busy}>
              <Plus size={16} /> Create link
            </button>
          </div>
        </div>
      </PermissionGate>
      {rows.length === 0 ? <EmptyState title="No payment links" hint="Create one to share a checkout URL." /> : null}
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Link</th>
                <th>Amount</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.title}</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{row.url}</div>
                  </td>
                  <td>
                    {row.currency} {row.amount}
                  </td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <IconTip label="Copy URL">
                        <button
                          className="btn btn-icon"
                          type="button"
                          onClick={() => void navigator.clipboard.writeText(row.url)}
                        >
                          <Copy size={16} />
                        </button>
                      </IconTip>
                      <IconTip label="Open">
                        <a className="btn btn-icon" href={row.url} target="_blank" rel="noreferrer">
                          <Link2 size={16} />
                        </a>
                      </IconTip>
                      <PermissionGate permission="products.update" can={can}>
                        <IconTip label="Delete">
                          <button className="btn btn-icon" type="button" onClick={() => setDeleting(row)}>
                            <Trash2 size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {deleting ? (
        <ConfirmModal
          title="Delete payment link"
          message={`Remove ${deleting.code}? The public URL will stop working.`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            paymentLinkClient
              .remove(deleting.id)
              .then(() => {
                setDeleting(null);
                return load();
              })
              .catch((err: Error) => onError(err.message))
              .finally(() => setBusy(false));
          }}
        />
      ) : null}
    </section>
  );
}
