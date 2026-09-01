'use client';

import { useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { couponClient, type CouponRow } from '@/lib/api/commerce';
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

const emptyForm = {
  code: '',
  name: '',
  type: 'PERCENTAGE',
  value: '10',
  minOrder: '0',
  maxDiscount: '',
  usageLimit: '',
  perCustomerLimit: '',
  isActive: true,
};

export default function CouponsPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<CouponRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<CouponRow> | null>(null);
  const [viewing, setViewing] = useState<CouponRow | null>(null);
  const [deleting, setDeleting] = useState<CouponRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await couponClient.list({ page, pageSize: 20, search: search || undefined });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load coupons');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  async function save() {
    setBusy(true);
    try {
      const body = {
        code: form.code,
        name: form.name,
        type: form.type,
        value: Number(form.value),
        minOrder: form.minOrder ? Number(form.minOrder) : undefined,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
        perCustomerLimit: form.perCustomerLimit ? Number(form.perCustomerLimit) : undefined,
        isActive: form.isActive,
      };
      if (editing?.id) await couponClient.update(editing.id, body);
      else await couponClient.create(body);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Coupons"
        description="Discount codes with limits, dates, and usage tracking"
        actions={
          <PermissionGate permission="coupons.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm(emptyForm);
                setEditing({});
              }}
            >
              <Plus size={16} /> Add coupon
            </button>
          </PermissionGate>
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search code or name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
          />
        </label>
        <button className="btn" type="button" onClick={() => void load()}>
          Search
        </button>
      </div>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No coupons found" hint="Create a coupon such as WELCOME10." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Type</th>
                <th>Value</th>
                <th>Used</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.code}</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{row.name}</div>
                  </td>
                  <td>{row.type}</td>
                  <td>{row.type === 'PERCENTAGE' ? `${row.value}%` : `₹${row.value}`}</td>
                  <td>
                    {row.usedCount}
                    {row.usageLimit != null ? ` / ${row.usageLimit}` : ''}
                  </td>
                  <td>
                    <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <IconTip label="View">
                        <button className="btn btn-icon" type="button" onClick={() => setViewing(row)}>
                          <Eye size={16} />
                        </button>
                      </IconTip>
                      <PermissionGate permission="coupons.update" can={can}>
                        <IconTip label="Edit">
                          <button
                            className="btn btn-icon"
                            type="button"
                            onClick={() => {
                              setForm({
                                code: row.code,
                                name: row.name,
                                type: row.type,
                                value: row.value,
                                minOrder: row.minOrder,
                                maxDiscount: row.maxDiscount ?? '',
                                usageLimit: row.usageLimit != null ? String(row.usageLimit) : '',
                                perCustomerLimit: row.perCustomerLimit != null ? String(row.perCustomerLimit) : '',
                                isActive: row.isActive,
                              });
                              setEditing(row);
                            }}
                          >
                            <Pencil size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="coupons.delete" can={can}>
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
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{total} coupons</span>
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

      {editing ? (
        <FormModal title={editing.id ? 'Edit coupon' : 'Add coupon'} onCancel={() => setEditing(null)} onSubmit={() => void save()} busy={busy}>
          <div className="form-grid">
            <div className="form-row">
              <label>Code</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required disabled={Boolean(editing.id)} />
            </div>
            <div className="form-row">
              <label>Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-row">
              <label>Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="PERCENTAGE">Percentage</option>
                <option value="FIXED">Fixed</option>
              </select>
            </div>
            <div className="form-row">
              <label>Value</label>
              <input value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Minimum order</label>
              <input value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Max discount</label>
              <input value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Usage limit</label>
              <input value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Per customer</label>
              <input value={form.perCustomerLimit} onChange={(e) => setForm({ ...form, perCustomerLimit: e.target.value })} />
            </div>
            <label className="check-row">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Active
            </label>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title={viewing.code} onClose={() => setViewing(null)}>
          <p>{viewing.name}</p>
          <p>
            {viewing.type} · {viewing.value} · min ₹{viewing.minOrder}
          </p>
          <p>
            Used {viewing.usedCount}
            {viewing.usageLimit != null ? ` / ${viewing.usageLimit}` : ''}
          </p>
          <StatusBadge status={viewing.isActive ? 'ACTIVE' : 'INACTIVE'} />
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete coupon"
          message={`Deactivate ${deleting.code}? Existing redemptions are kept.`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            couponClient
              .remove(deleting.id)
              .then(() => {
                setDeleting(null);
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
