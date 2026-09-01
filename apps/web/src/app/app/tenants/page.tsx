'use client';

import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { tenantClient } from '@/lib/api/resources';
import { plansClient, type PlanRow } from '@/lib/api/billing';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  PermissionGate,
  StatusBadge,
} from '@/components/ui/primitives';
import { ConfirmModal, FormModal } from '@/components/ui/overlays';

type Tenant = {
  id: string;
  name: string;
  slug: string;
  email?: string | null;
  status: string;
  currency: string;
};

export default function TenantsPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', email: '', planCode: 'GROWTH' });
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Tenant | null>(null);
  const [plans, setPlans] = useState<PlanRow[]>([]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await tenantClient.list({ page: 1, pageSize: 50 });
      setRows(res.data.items as Tenant[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load businesses');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Businesses"
        description="Tenants operating on the platform"
        actions={
          <PermissionGate permission="tenants.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm({ name: '', slug: '', email: '', planCode: plans[1]?.code ?? plans[0]?.code ?? 'GROWTH' });
                plansClient
                  .list({ page: 1, pageSize: 50 })
                  .then((res) => setPlans(res.data.items))
                  .catch(() => setPlans([]));
                setCreating(true);
              }}
            >
              <Plus size={16} /> Add business
            </button>
          </PermissionGate>
        }
      />
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && rows.length === 0 ? <EmptyState title="No businesses yet" /> : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Email</th>
                <th>Currency</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.slug}</td>
                  <td>{row.email ?? '—'}</td>
                  <td>{row.currency}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <PermissionGate permission="tenants.suspend" can={can}>
                        <button
                          className="btn"
                          type="button"
                          onClick={() =>
                            void (row.status === 'ACTIVE'
                              ? tenantClient.suspend(row.id)
                              : tenantClient.activate(row.id)
                            ).then(load)
                          }
                        >
                          {row.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      </PermissionGate>
                      <PermissionGate permission="tenants.delete" can={can}>
                        <button className="btn" type="button" onClick={() => setDeleting(row)}>
                          Delete
                        </button>
                      </PermissionGate>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {creating ? (
        <FormModal
          title="Create business"
          busy={busy}
          onCancel={() => setCreating(false)}
          onSubmit={() => {
            setBusy(true);
            tenantClient
              .create({
                name: form.name,
                slug: form.slug,
                email: form.email || undefined,
                planCode: form.planCode || undefined,
              })
              .then(() => {
                setCreating(false);
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <div className="form-grid">
            <div className="form-row">
              <label>Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Slug</label>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Email</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Plan</label>
              <select value={form.planCode} onChange={(e) => setForm({ ...form, planCode: e.target.value })}>
                <option value="">No subscription yet</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.code}>
                    {plan.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </FormModal>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete business"
          message={`Delete ${deleting.name}? Tenant data will be soft-deleted.`}
          onCancel={() => setDeleting(null)}
          busy={busy}
          onConfirm={() => {
            setBusy(true);
            tenantClient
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
