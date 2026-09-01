'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import {
  featureFlagsClient,
  limitLabel,
  type Entitlements,
  type FlagRow,
} from '@/lib/api/billing';
import { EmptyState, ErrorState, LoadingState, PageHeader, PermissionGate } from '@/components/ui/primitives';

export default function FeatureFlagsPage() {
  const { can, session } = useAuth();
  const isPlatform = Boolean(session?.tenant.isPlatform);
  const [items, setItems] = useState<FlagRow[]>([]);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await featureFlagsClient.list();
      setItems(res.data.items);
      setEntitlements(res.data.entitlements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load feature flags');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function toggle(tenantId: string, code: string, enabled: boolean) {
    setBusy(`${tenantId}:${code}`);
    setError(null);
    try {
      await featureFlagsClient.upsert({ tenantId, code, enabled });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update flag');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Feature flags"
        description="Server-checked flags. Plan assignment syncs these; only the platform can override."
      />
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {entitlements && !entitlements.platform ? (
        <div className="grid-cards" style={{ marginBottom: 16 }}>
          {(['users', 'products', 'orders'] as const).map((key) => (
            <div className="card card-body stat" key={key}>
              <h3>{key}</h3>
              <strong>
                {entitlements.usage[key]} / {limitLabel(entitlements.limits[key])}
              </strong>
            </div>
          ))}
        </div>
      ) : null}
      {!loading && items.length === 0 ? <EmptyState title="No feature flags" /> : null}
      {!loading && items.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                {isPlatform ? <th>Business</th> : null}
                <th>Flag</th>
                <th>Enabled</th>
              </tr>
            </thead>
            <tbody>
              {items.flatMap((row) =>
                row.flags.map((flag) => (
                  <tr key={`${row.tenantId}-${flag.code}`}>
                    {isPlatform ? <td>{row.name ?? row.slug ?? row.tenantId}</td> : null}
                    <td>{flag.label}</td>
                    <td>
                      <PermissionGate permission="feature_flags.update" can={can}>
                        <label className="check-row">
                          <input
                            type="checkbox"
                            checked={flag.enabled}
                            disabled={busy === `${row.tenantId}:${flag.code}`}
                            onChange={(e) => void toggle(row.tenantId, flag.code, e.target.checked)}
                          />
                          {flag.enabled ? 'On' : 'Off'}
                        </label>
                      </PermissionGate>
                      {!can('feature_flags.update') ? <span>{flag.enabled ? 'On' : 'Off'}</span> : null}
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
