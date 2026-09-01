'use client';

import { useEffect, useState } from 'react';
import { Eye, Plus, Search } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { tenantClient } from '@/lib/api/resources';
import {
  limitLabel,
  plansClient,
  subscriptionsClient,
  type PlanRow,
  type SubscriptionRow,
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

export default function SubscriptionsPage() {
  const { can, session } = useAuth();
  const isPlatform = Boolean(session?.tenant.isPlatform);
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [tenants, setTenants] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [changing, setChanging] = useState<SubscriptionRow | null>(null);
  const [cancelling, setCancelling] = useState<SubscriptionRow | null>(null);
  const [viewing, setViewing] = useState<SubscriptionRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ tenantId: '', planId: '', trial: true });
  const [nextPlanId, setNextPlanId] = useState('');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [subs, planRes] = await Promise.all([
        subscriptionsClient.list({ page, pageSize: 20, search: search || undefined, status: status || undefined }),
        isPlatform ? plansClient.list({ page: 1, pageSize: 50 }) : Promise.resolve(null),
      ]);
      setRows(subs.data.items);
      setTotal(subs.data.meta.total);
      if (planRes) setPlans(planRes.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subscriptions');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  async function openAssign() {
    setError(null);
    try {
      const res = await tenantClient.list({ page: 1, pageSize: 100 });
      setTenants(res.data.items as { id: string; name: string; slug: string }[]);
      setForm({ tenantId: '', planId: plans[0]?.id ?? '', trial: true });
      setAssigning(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load businesses');
    }
  }

  return (
    <div>
      <PageHeader
        title="Subscriptions"
        description={isPlatform ? 'Assign and manage business plans' : 'Your current plan and billing period'}
        actions={
          isPlatform ? (
            <PermissionGate permission="subscriptions.create" can={can}>
              <button className="btn btn-primary" type="button" onClick={() => void openAssign()}>
                <Plus size={16} /> Assign plan
              </button>
            </PermissionGate>
          ) : null
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder={isPlatform ? 'Search business or plan' : 'Search'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
          />
        </label>
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">All statuses</option>
          <option value="TRIALING">Trialing</option>
          <option value="ACTIVE">Active</option>
          <option value="PAST_DUE">Past due</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="EXPIRED">Expired</option>
        </select>
        <button className="btn" type="button" onClick={() => void load()}>
          Search
        </button>
      </div>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No subscriptions" hint={isPlatform ? 'Assign a plan to a business.' : 'Ask the platform to assign a plan.'} />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                {isPlatform ? <th>Business</th> : null}
                <th>Plan</th>
                <th>Status</th>
                <th>Period</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {isPlatform ? <td>{row.tenant?.name ?? row.tenantId}</td> : null}
                  <td>
                    <strong>{row.plan?.name ?? '—'}</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                      {row.plan ? `₹${row.plan.price}` : ''}
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>{new Date(row.currentPeriodEnd).toLocaleDateString()}</td>
                  <td>
                    <div className="row-actions">
                      <IconTip label="View">
                        <button
                          className="btn btn-icon"
                          type="button"
                          onClick={() => {
                            subscriptionsClient
                              .get(row.id)
                              .then((res) => setViewing(res.data))
                              .catch((err: Error) => setError(err.message));
                          }}
                        >
                          <Eye size={16} />
                        </button>
                      </IconTip>
                      {isPlatform ? (
                        <>
                          <PermissionGate permission="subscriptions.update" can={can}>
                            <button
                              className="btn"
                              type="button"
                              onClick={() => {
                                setNextPlanId(plans.find((p) => p.id !== row.planId)?.id ?? '');
                                setChanging(row);
                              }}
                            >
                              Change plan
                            </button>
                          </PermissionGate>
                          {['TRIALING', 'ACTIVE', 'PAST_DUE'].includes(row.status) ? (
                            <PermissionGate permission="subscriptions.cancel" can={can}>
                              <button className="btn" type="button" onClick={() => setCancelling(row)}>
                                Cancel
                              </button>
                            </PermissionGate>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{total} subscriptions</span>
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

      {assigning ? (
        <FormModal
          title="Assign plan"
          busy={busy}
          onCancel={() => setAssigning(false)}
          onSubmit={() => {
            setBusy(true);
            subscriptionsClient
              .assign({ tenantId: form.tenantId, planId: form.planId, trial: form.trial })
              .then(() => {
                setAssigning(false);
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <div className="form-grid">
            <div className="form-row">
              <label>Business</label>
              <select value={form.tenantId} onChange={(e) => setForm({ ...form, tenantId: e.target.value })} required>
                <option value="">Select</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.slug})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>Plan</label>
              <select value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })} required>
                <option value="">Select</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · ₹{p.price}
                  </option>
                ))}
              </select>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={form.trial} onChange={(e) => setForm({ ...form, trial: e.target.checked })} />
              Start as trial
            </label>
          </div>
        </FormModal>
      ) : null}

      {changing ? (
        <FormModal
          title={`Change plan for ${changing.tenant?.name ?? 'business'}`}
          busy={busy}
          onCancel={() => setChanging(null)}
          onSubmit={() => {
            setBusy(true);
            subscriptionsClient
              .changePlan(changing.id, nextPlanId)
              .then(() => {
                setChanging(null);
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <div className="form-row">
            <label>New plan</label>
            <select value={nextPlanId} onChange={(e) => setNextPlanId(e.target.value)} required>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {limitLabel(p.maxUsers)} users
                </option>
              ))}
            </select>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title={viewing.plan?.name ?? 'Subscription'} onClose={() => setViewing(null)}>
          <p>{viewing.tenant?.name}</p>
          <StatusBadge status={viewing.status} />
          <p>Period ends {new Date(viewing.currentPeriodEnd).toLocaleString()}</p>
          {viewing.plan ? (
            <p>
              Limits: {limitLabel(viewing.plan.maxUsers)} users · {limitLabel(viewing.plan.maxProducts)} products
            </p>
          ) : null}
          {(viewing.invoices ?? []).length ? (
            <ul>
              {viewing.invoices!.map((inv) => (
                <li key={inv.id}>
                  {inv.invoiceNumber} · ₹{inv.amount} · {inv.status}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>No invoices on this subscription.</p>
          )}
        </ViewDrawer>
      ) : null}

      {cancelling ? (
        <ConfirmModal
          title="Cancel subscription"
          message={`Cancel ${cancelling.plan?.name ?? 'this plan'} for ${cancelling.tenant?.name ?? 'this business'}? Access stops immediately.`}
          confirmLabel="Cancel subscription"
          busy={busy}
          onCancel={() => setCancelling(null)}
          onConfirm={() => {
            setBusy(true);
            subscriptionsClient
              .cancel(cancelling.id)
              .then(() => {
                setCancelling(null);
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
