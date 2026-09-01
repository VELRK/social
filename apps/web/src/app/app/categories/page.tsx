'use client';

import { useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { categoryClient, type CategoryRow } from '@/lib/api/catalog';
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

export default function CategoriesPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<CategoryRow> | null>(null);
  const [viewing, setViewing] = useState<CategoryRow | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', parentId: '', seoTitle: '', description: '' });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await categoryClient.list({ page, pageSize: 20, search: search || undefined });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load categories');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  function openCreate() {
    setForm({ name: '', slug: '', parentId: '', seoTitle: '', description: '' });
    setEditing({});
  }

  function openEdit(row: CategoryRow) {
    setForm({
      name: row.name,
      slug: row.slug,
      parentId: row.parentId ?? '',
      seoTitle: '',
      description: '',
    });
    setEditing(row);
  }

  async function save() {
    setBusy(true);
    try {
      const body = {
        name: form.name,
        slug: form.slug || undefined,
        parentId: form.parentId || undefined,
        seoTitle: form.seoTitle || undefined,
        description: form.description || undefined,
      };
      if (editing?.id) await categoryClient.update(editing.id, body);
      else await categoryClient.create(body);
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
        title="Categories"
        description="Hierarchical catalog structure for this business"
        actions={
          <PermissionGate permission="categories.create" can={can}>
            <button className="btn btn-primary" type="button" onClick={openCreate}>
              <Plus size={16} /> Add category
            </button>
          </PermissionGate>
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search categories"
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
        <EmptyState title="No categories yet" hint="Create a category to organize products." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Parent</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.slug}</td>
                  <td>{row.parent?.name ?? '—'}</td>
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
                      <PermissionGate permission="categories.update" can={can}>
                        <IconTip label="Edit">
                          <button className="btn btn-icon" type="button" onClick={() => openEdit(row)}>
                            <Pencil size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="categories.delete" can={can}>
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
            <span>{total} categories</span>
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
        <FormModal title={editing.id ? 'Edit category' : 'Add category'} onCancel={() => setEditing(null)} onSubmit={() => void save()} busy={busy}>
          <div className="form-grid">
            <div className="form-row">
              <label>Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-row">
              <label>Slug</label>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Parent</label>
              <select value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                <option value="">None</option>
                {rows
                  .filter((row) => row.id !== editing.id)
                  .map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="form-row">
              <label>SEO title</label>
              <input value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Description</label>
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
            </div>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title="Category" onClose={() => setViewing(null)}>
          <p>
            <strong>{viewing.name}</strong>
          </p>
          <p>{viewing.slug}</p>
          <p>Parent: {viewing.parent?.name ?? '—'}</p>
          <StatusBadge status={viewing.isActive ? 'ACTIVE' : 'INACTIVE'} />
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete category"
          message={`Delete ${deleting.name}? Products using it must be reassigned first.`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            categoryClient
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
