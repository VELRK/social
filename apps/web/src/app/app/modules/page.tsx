'use client';

import { useEffect, useState } from 'react';
import { moduleClient } from '@/lib/api/resources';
import { ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui/primitives';
import { ModuleIcon } from '@/components/ui/module-icon';

type Mod = {
  id: string;
  code: string;
  name: string;
  icon: string;
  route: string | null;
  scope: string;
  isActive: boolean;
  actions: { code: string; name: string }[];
};

export default function ModulesPage() {
  const [rows, setRows] = useState<Mod[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    moduleClient
      .list()
      .then((res) => setRows(res.data as Mod[]))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title="Modules" description="Platform module catalog and actions" />
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Module</th>
              <th>Code</th>
              <th>Scope</th>
              <th>Route</th>
              <th>Actions</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                    <ModuleIcon name={row.icon} /> {row.name}
                  </span>
                </td>
                <td>{row.code}</td>
                <td>{row.scope}</td>
                <td>{row.route ?? '—'}</td>
                <td>{row.actions.map((a) => a.name).join(', ')}</td>
                <td>
                  <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
