'use client';

import { useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import {
  FEATURE_FLAG_CODES,
  FEATURE_FLAG_LABELS,
  limitLabel,
  plansClient,
  type PlanRow,
} from '@/lib/api/billing';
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
  description: '',
  price: '499',
  interval: 'MONTHLY' as 'MONTHLY' | 'YEARLY',
  trialDays: '14',
  maxUsers: '3',
  maxProducts: '50',
  maxOrders: '100',
  isActive: true,
  isPublic: true,
  features: FEATURE_FLAG_CODES.map((code) => ({ code, enabled: false })),
};

export default function PlansPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<PlanRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<PlanRow> | null>(null);
  const [viewing, setViewing] = useState<PlanRow | null>(null);
  const [deleting, setDeleting] = useState<PlanRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await plansClient.list({ page, pageSize: 20, search: search || undefined });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load plans');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  function openCreate() {
    setForm(emptyForm);
    setEditing({});
  }

  function openEdit(row: PlanRow) {
    setForm({
      code: row.code,
      name: row.name,
      description: row.description ?? '',
      price: row.price,
      interval: row.interval,
      trialDays: String(row.trialDays),
      maxUsers: row.maxUsers != null ? String(row.maxUsers) : '',
      maxProducts: row.maxProducts != null ? String(row.maxProducts) : '',
      maxOrders: row.maxOrders != null ? String(row.maxOrders) : '',
      isActive: row.isActive,
      isPublic: row.isPublic,
      features: FEATURE_FLAG_CODES.map((code) => ({
        code,
        enabled: row.features.find((f) => f.code === code)?.enabled ?? false,
      })),
    });
    setEditing(row);
  }

  async function save() {
    setBusy(true);
    try {
      const body = {
        name: form.name,
        description: form.description || undefined,
        price: Number(form.price),
        interval: form.interval,
        trialDays: Number(form.trialDays) || 0,
        maxUsers: form.maxUsers ? Number(form.maxUsers) : undefined,
        maxProducts: form.maxProducts ? Number(form.maxProducts) : undefined,
        maxOrders: form.maxOrders ? Number(form.maxOrders) : undefined,
        isActive: form.isActive,
        isPublic: form.isPublic,
        features: form.features,
      };
      if (editing?.id) await plansClient.update(editing.id, body);
      else await plansClient.create({ ...body, code: form.code });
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
        title="Plans"
        description="SaaS catalog, limits, and feature flags for each plan"
        actions={
          <PermissionGate permission="plans.create" can={can}>
            <button className="btn btn-primary" type="button" onClick={openCreate}>
              <Plus size={16} /> Add plan
            </button>
          </PermissionGate>
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search name or code"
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
        <EmptyState title="No plans yet" hint="Create Starter, Growth, and Scale plans." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Plan</th>
                <th>Price</th>
                <th>Limits</th>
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
                  <td>
                    ₹{row.price} / {row.interval === 'YEARLY' ? 'year' : 'month'}
                  </td>
                  <td>
                    {limitLabel(row.maxUsers)} users · {limitLabel(row.maxProducts)} products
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
                      <PermissionGate permission="plans.update" can={can}>
                        <IconTip label="Edit">
                          <button className="btn btn-icon" type="button" onClick={() => openEdit(row)}>
                            <Pencil size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="plans.delete" can={can}>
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
            <span>{total} plans</span>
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
        <FormModal title={editing.id ? 'Edit plan' : 'Add plan'} onCancel={() => setEditing(null)} onSubmit={() => void save()} busy={busy} wide>
          <div className="form-grid">
            <div className="form-row">
              <label>Code</label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                required
                disabled={Boolean(editing.id)}
              />
            </div>
            <div className="form-row">
              <label>Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-row">
              <label>Price (INR)</label>
              <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </div>
            <div className="form-row">
              <label>Interval</label>
              <select value={form.interval} onChange={(e) => setForm({ ...form, interval: e.target.value as 'MONTHLY' | 'YEARLY' })}>
                <option value="MONTHLY">Monthly</option>
                <option value="YEARLY">Yearly</option>
              </select>
            </div>
            <div className="form-row">
              <label>Trial days</label>
              <input value={form.trialDays} onChange={(e) => setForm({ ...form, trialDays: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Max users (blank = unlimited)</label>
              <input value={form.maxUsers} onChange={(e) => setForm({ ...form, maxUsers: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Max products</label>
              <input value={form.maxProducts} onChange={(e) => setForm({ ...form, maxProducts: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Max orders</label>
              <input value={form.maxOrders} onChange={(e) => setForm({ ...form, maxOrders: e.target.value })} />
            </div>
            <div className="form-row" style={{ gridColumn: '1 / -1' }}>
              <label>Description</label>
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
            </div>
            <label className="check-row">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Active
            </label>
            <label className="check-row">
              <input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />
              Public catalog
            </label>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Features</strong>
              {form.features.map((feature) => (
                <label className="check-row" key={feature.code}>
                  <input
                    type="checkbox"
                    checked={feature.enabled}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        features: form.features.map((f) =>
                          f.code === feature.code ? { ...f, enabled: e.target.checked } : f,
                        ),
                      })
                    }
                  />
                  {FEATURE_FLAG_LABELS[feature.code as (typeof FEATURE_FLAG_CODES)[number]]}
                </label>
              ))}
            </div>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title={viewing.name} onClose={() => setViewing(null)}>
          <p>{viewing.description || 'No description'}</p>
          <p>
            ₹{viewing.price} / {viewing.interval.toLowerCase()} · {viewing.trialDays} day trial
          </p>
          <p>
            Users {limitLabel(viewing.maxUsers)} · Products {limitLabel(viewing.maxProducts)} · Orders{' '}
            {limitLabel(viewing.maxOrders)}
          </p>
          <StatusBadge status={viewing.isActive ? 'ACTIVE' : 'INACTIVE'} />
          <ul>
            {viewing.features.map((f) => (
              <li key={f.code}>
                {FEATURE_FLAG_LABELS[f.code as (typeof FEATURE_FLAG_CODES)[number]] ?? f.code}: {f.enabled ? 'On' : 'Off'}
              </li>
            ))}
          </ul>
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete plan"
          message={`Soft-delete ${deleting.name}? Plans with active subscriptions cannot be deleted.`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            plansClient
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
