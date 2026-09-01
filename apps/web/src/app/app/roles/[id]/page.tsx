'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { roleClient, type PermissionMatrixModule, type RoleRow } from '@/lib/api/roles';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';

export default function RoleMatrixPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [role, setRole] = useState<RoleRow | null>(null);
  const [modules, setModules] = useState<PermissionMatrixModule[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([roleClient.get(params.id), roleClient.matrix()])
      .then(([roleRes, matrixRes]) => {
        setRole(roleRes.data);
        setModules(matrixRes.data);
        setSelected(new Set(roleRes.data.permissionIds ?? []));
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [params.id]);

  const allIds = useMemo(
    () => modules.flatMap((m) => m.actions.map((a) => a.permissionId).filter(Boolean) as string[]),
    [modules],
  );

  function toggle(id: string | null) {
    if (!id) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleModule(mod: PermissionMatrixModule, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const action of mod.actions) {
        if (!action.permissionId) continue;
        if (on) next.add(action.permissionId);
        else next.delete(action.permissionId);
      }
      return next;
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await roleClient.setPermissions(params.id, [...selected]);
      setRole(res.data);
      toast('Permissions saved');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState />;
  if (!role) return <ErrorState message={error ?? 'Role not found'} />;

  return (
    <div>
      <PageHeader
        title={role.name}
        description="Permission matrix — select module actions for this role"
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" type="button" onClick={() => router.push('/app/roles')}>
              Back
            </button>
            <button className="btn" type="button" onClick={() => setSelected(new Set(allIds))}>
              Select all
            </button>
            <button className="btn" type="button" onClick={() => setSelected(new Set())}>
              Clear all
            </button>
            <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void save()}>
              {busy ? 'Saving…' : 'Save permissions'}
            </button>
          </div>
        }
      />
      {error ? <ErrorState message={error} /> : null}
      <div className="card table-wrap">
        <table className="matrix">
          <thead>
            <tr>
              <th>Module</th>
              <th>View</th>
              <th>Create</th>
              <th>Update</th>
              <th>Delete</th>
              <th>Export</th>
              <th>Other</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {modules.map((mod) => {
              const byCode = Object.fromEntries(mod.actions.map((a) => [a.code, a]));
              const others = mod.actions.filter(
                (a) => !['view', 'create', 'update', 'delete', 'export'].includes(a.code),
              );
              return (
                <tr key={mod.id}>
                  <td>{mod.name}</td>
                  {['view', 'create', 'update', 'delete', 'export'].map((code) => {
                    const action = byCode[code];
                    return (
                      <td key={code}>
                        {action?.permissionId ? (
                          <input
                            type="checkbox"
                            checked={selected.has(action.permissionId)}
                            onChange={() => toggle(action.permissionId)}
                          />
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  })}
                  <td>
                    {others.map((action) =>
                      action.permissionId ? (
                        <label key={action.id} style={{ display: 'block' }}>
                          <input
                            type="checkbox"
                            checked={selected.has(action.permissionId)}
                            onChange={() => toggle(action.permissionId)}
                          />{' '}
                          {action.name}
                        </label>
                      ) : null,
                    )}
                  </td>
                  <td>
                    <button className="btn btn-ghost" type="button" onClick={() => toggleModule(mod, true)}>
                      All
                    </button>
                    <button className="btn btn-ghost" type="button" onClick={() => toggleModule(mod, false)}>
                      Clear
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
