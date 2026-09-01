'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Pencil, Plus, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { roleClient, type RoleRow } from '@/lib/api/roles';
import {
  EmptyState,
  ErrorState,
  IconTip,
  LoadingState,
  PageHeader,
  PermissionGate,
  StatusBadge,
} from '@/components/ui/primitives';
import { ConfirmModal, FormModal } from '@/components/ui/overlays';

export default function RolesPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<RoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [deleting, setDeleting] = useState<RoleRow | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await roleClient.list({ page: 1, pageSize: 50 });
      setRows(res.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load roles');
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
        title="Roles"
        description="Custom roles and permission sets for this business"
        actions={
          <PermissionGate permission="roles.create" can={can}>
            <button className="btn btn-primary" type="button" onClick={() => setCreating(true)}>
              <Plus size={16} /> New role
            </button>
          </PermissionGate>
        }
      />
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && rows.length === 0 ? <EmptyState title="No roles yet" /> : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Role</th>
                <th>Code</th>
                <th>Permissions</th>
                <th>Users</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((role) => (
                <tr key={role.id}>
                  <td>
                    <Shield size={14} style={{ marginRight: 8 }} />
                    {role.name} {role.isSystem ? <span className="badge badge-muted">System</span> : null}
                  </td>
                  <td>{role.code}</td>
                  <td>{role._count?.rolePermissions ?? 0}</td>
                  <td>{role._count?.userRoles ?? 0}</td>
                  <td>
                    <StatusBadge status={role.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <PermissionGate permission="roles.update" can={can}>
                        <IconTip label="Edit permissions">
                          <Link className="btn btn-icon" href={`/app/roles/${role.id}`}>
                            <Pencil size={16} />
                          </Link>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="roles.delete" can={can}>
                        <IconTip label="Delete">
                          <button
                            className="btn btn-icon"
                            type="button"
                            disabled={role.isSystem}
                            onClick={() => setDeleting(role)}
                          >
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

      {creating ? (
        <FormModal
          title="Create role"
          busy={busy}
          onCancel={() => setCreating(false)}
          onSubmit={() => {
            setBusy(true);
            roleClient
              .create({ name, description })
              .then(() => {
                setCreating(false);
                setName('');
                setDescription('');
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <div className="form-grid">
            <div className="form-row">
              <label>Role name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="form-row">
              <label>Description</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>
        </FormModal>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete role"
          message={`Are you sure you want to delete ${deleting.name}?`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            roleClient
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
