'use client';

import { useEffect, useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { shippingClient, type ShippingMethodRow } from '@/lib/api/commerce';
import {
  EmptyState,
  ErrorState,
  IconTip,
  LoadingState,
  PageHeader,
  PermissionGate,
  StatusBadge,
} from '@/components/ui/primitives';
import { FormModal } from '@/components/ui/overlays';

const emptyForm = {
  code: '',
  name: '',
  type: 'FLAT',
  rate: '0',
  minOrderForFree: '',
  estimatedDays: '5',
  carrier: '',
  isActive: true,
};

export default function ShippingPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<ShippingMethodRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<ShippingMethodRow> | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await shippingClient.list({ page, pageSize: 20, search: search || undefined });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load shipping methods');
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
        rate: Number(form.rate),
        minOrderForFree: form.minOrderForFree ? Number(form.minOrderForFree) : undefined,
        estimatedDays: form.estimatedDays ? Number(form.estimatedDays) : undefined,
        carrier: form.carrier || undefined,
        isActive: form.isActive,
      };
      if (editing?.id) await shippingClient.update(editing.id, body);
      else await shippingClient.create(body);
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
        title="Shipping"
        description="Delivery methods, rates, and estimated days"
        actions={
          <PermissionGate permission="shipping.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm(emptyForm);
                setEditing({});
              }}
            >
              <Plus size={16} /> Add method
            </button>
          </PermissionGate>
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search methods"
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
        <EmptyState title="No shipping methods" hint="Add a method before quoting checkout." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Method</th>
                <th>Type</th>
                <th>Rate</th>
                <th>ETA</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{row.code}</div>
                  </td>
                  <td>{row.type}</td>
                  <td>₹{row.rate}</td>
                  <td>{row.estimatedDays ? `${row.estimatedDays} days` : '—'}</td>
                  <td>
                    <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  <td>
                    <PermissionGate permission="shipping.update" can={can}>
                      <IconTip label="Edit">
                        <button
                          className="btn btn-icon"
                          type="button"
                          onClick={() => {
                            setForm({
                              code: row.code,
                              name: row.name,
                              type: row.type,
                              rate: row.rate,
                              minOrderForFree: row.minOrderForFree ?? '',
                              estimatedDays: String(row.estimatedDays ?? ''),
                              carrier: row.carrier ?? '',
                              isActive: row.isActive,
                            });
                            setEditing(row);
                          }}
                        >
                          <Pencil size={16} />
                        </button>
                      </IconTip>
                    </PermissionGate>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{total} methods</span>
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
        <FormModal title={editing.id ? 'Edit shipping method' : 'Add shipping method'} onCancel={() => setEditing(null)} onSubmit={() => void save()} busy={busy}>
          <div className="form-grid">
            <div className="form-row">
              <label>Code</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required disabled={Boolean(editing.id)} />
            </div>
            <div className="form-row">
              <label>Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-row">
              <label>Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="FLAT">Flat</option>
                <option value="FREE_ABOVE">Free above minimum</option>
              </select>
            </div>
            <div className="form-row">
              <label>Rate</label>
              <input value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Free above</label>
              <input value={form.minOrderForFree} onChange={(e) => setForm({ ...form, minOrderForFree: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Estimated days</label>
              <input value={form.estimatedDays} onChange={(e) => setForm({ ...form, estimatedDays: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Carrier</label>
              <input value={form.carrier} onChange={(e) => setForm({ ...form, carrier: e.target.value })} />
            </div>
            <label className="check-row">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Active
            </label>
          </div>
        </FormModal>
      ) : null}
    </div>
  );
}
