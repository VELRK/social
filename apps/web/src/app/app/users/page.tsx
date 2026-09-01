'use client';

import { useEffect, useState } from 'react';
import { Eye, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { userClient, type UserRow } from '@/lib/api/users';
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
import { ConfirmModal, FormModal, ViewDrawer } from '@/components/ui/overlays';
import { FilterBar, Pagination, SearchBar } from '@/components/ui/filters';

export default function UsersPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [editing, setEditing] = useState<Partial<UserRow> | null>(null);
  const [viewing, setViewing] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    password: '',
    roleIds: [] as string[],
  });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await userClient.list({
        page,
        pageSize: 20,
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    roleClient.list({ page: 1, pageSize: 100 }).then((res) => setRoles(res.data.items)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  function openCreate() {
    setForm({ email: '', firstName: '', lastName: '', phone: '', password: '', roleIds: [] });
    setEditing({});
  }

  function openEdit(user: UserRow) {
    setForm({
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone ?? '',
      password: '',
      roleIds: user.userRoles.map((r) => r.role.id),
    });
    setEditing(user);
  }

  async function save() {
    setBusy(true);
    try {
      if (editing?.id) {
        await userClient.update(editing.id, {
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone,
          roleIds: form.roleIds,
        });
      } else {
        await userClient.create(form);
      }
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
        title="Users"
        description="People who can access this business"
        actions={
          <PermissionGate permission="users.create" can={can}>
            <button className="btn btn-primary" type="button" onClick={openCreate}>
              <Plus size={16} /> Add user
            </button>
          </PermissionGate>
        }
      />
      <FilterBar>
        <SearchBar
          placeholder="Search name, email, phone"
          value={search}
          onChange={setSearch}
          onSubmit={() => void load()}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="PENDING">Pending</option>
          <option value="LOCKED">Locked</option>
        </select>
        <button className="btn" type="button" onClick={() => void load()}>
          Search
        </button>
      </FilterBar>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No users found" hint="Create a user or adjust filters." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Roles</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.id}>
                  <td>
                    {user.firstName} {user.lastName}
                  </td>
                  <td>{user.email}</td>
                  <td>{user.userRoles.map((r) => r.role.name).join(', ') || '—'}</td>
                  <td>
                    <StatusBadge status={user.status} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <PermissionGate permission="users.view" can={can}>
                        <IconTip label="View">
                          <button className="btn btn-icon" type="button" onClick={() => setViewing(user)}>
                            <Eye size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="users.update" can={can}>
                        <IconTip label="Edit">
                          <button className="btn btn-icon" type="button" onClick={() => openEdit(user)}>
                            <Pencil size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="users.delete" can={can}>
                        <IconTip label="More">
                          <button className="btn btn-icon" type="button" onClick={() => setDeleting(user)}>
                            <MoreHorizontal size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} total={total} onPageChange={setPage} label={`${total} users`} />
        </div>
      ) : null}

      {editing ? (
        <FormModal
          title={editing.id ? 'Edit user' : 'Add user'}
          onCancel={() => setEditing(null)}
          onSubmit={() => void save()}
          busy={busy}
        >
          <div className="form-grid">
            {!editing.id ? (
              <div className="form-row">
                <label>Email</label>
                <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
            ) : null}
            <div className="form-row">
              <label>First name</label>
              <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Last name</label>
              <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            {!editing.id ? (
              <div className="form-row">
                <label>Password (optional)</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
            ) : null}
            <div className="form-row">
              <label>Roles</label>
              <select
                multiple
                value={form.roleIds}
                onChange={(e) =>
                  setForm({ ...form, roleIds: Array.from(e.target.selectedOptions).map((o) => o.value) })
                }
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title="User details" onClose={() => setViewing(null)}>
          <p>
            <strong>
              {viewing.firstName} {viewing.lastName}
            </strong>
          </p>
          <p>{viewing.email}</p>
          <p>
            <StatusBadge status={viewing.status} />
          </p>
          <p>Roles: {viewing.userRoles.map((r) => r.role.name).join(', ') || '—'}</p>
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete user"
          message={`Are you sure you want to delete ${deleting.email}?`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            userClient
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
