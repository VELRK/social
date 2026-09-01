'use client';

import { useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { whatsappClient, type WhatsAppTemplate } from '@/lib/api/whatsapp';
import { mediaUrl } from '@/lib/api/catalog';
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
  name: '',
  language: 'en',
  category: 'MARKETING',
  headerType: 'NONE' as WhatsAppTemplate['headerType'],
  headerText: '',
  headerMediaUrl: '',
  body: '',
  footer: '',
  status: 'DRAFT',
};

export default function WhatsAppTemplatesPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<WhatsAppTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<WhatsAppTemplate> | null>(null);
  const [viewing, setViewing] = useState<WhatsAppTemplate | null>(null);
  const [deleting, setDeleting] = useState<WhatsAppTemplate | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState<File | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await whatsappClient.templates({ page, pageSize: 20, search: search || undefined });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load templates');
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
    setError(null);
    try {
      const body = {
        name: form.name,
        language: form.language,
        category: form.category,
        headerType: form.headerType,
        headerText: form.headerText || undefined,
        headerMediaUrl: form.headerMediaUrl || undefined,
        body: form.body,
        footer: form.footer || undefined,
        status: form.status,
      };
      const saved = editing?.id
        ? await whatsappClient.updateTemplate(editing.id, body)
        : await whatsappClient.createTemplate(body);
      if (file) await whatsappClient.uploadTemplateMedia(saved.data.id, file);
      setEditing(null);
      setFile(null);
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
        title="Message templates"
        description="Create WhatsApp templates with optional image or video headers"
        actions={
          <PermissionGate permission="whatsapp.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm(emptyForm);
                setFile(null);
                setEditing({});
              }}
            >
              <Plus size={16} /> Add template
            </button>
          </PermissionGate>
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search templates"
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
        <EmptyState title="No templates" hint="Add a marketing template with an image or video header." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Template</th>
                <th>Header</th>
                <th>Language</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{row.body.slice(0, 80)}</div>
                  </td>
                  <td>{row.headerType}</td>
                  <td>{row.language}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <IconTip label="View">
                        <button className="btn btn-icon" type="button" onClick={() => setViewing(row)}>
                          <Eye size={16} />
                        </button>
                      </IconTip>
                      <PermissionGate permission="whatsapp.update" can={can}>
                        <IconTip label="Edit">
                          <button
                            className="btn btn-icon"
                            type="button"
                            onClick={() => {
                              setForm({
                                name: row.name,
                                language: row.language,
                                category: row.category,
                                headerType: row.headerType,
                                headerText: row.headerText ?? '',
                                headerMediaUrl: row.headerMediaUrl ?? '',
                                body: row.body,
                                footer: row.footer ?? '',
                                status: row.status,
                              });
                              setFile(null);
                              setEditing(row);
                            }}
                          >
                            <Pencil size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="whatsapp.delete" can={can}>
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
            <span>{total} templates</span>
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
        <FormModal
          title={editing.id ? 'Edit template' : 'Add template'}
          onCancel={() => setEditing(null)}
          onSubmit={() => void save()}
          busy={busy}
          wide
        >
          <div className="form-grid two">
            <div className="form-row">
              <label>Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
                required
                disabled={Boolean(editing.id)}
              />
            </div>
            <div className="form-row">
              <label>Language</label>
              <input value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="MARKETING">Marketing</option>
                <option value="UTILITY">Utility</option>
                <option value="AUTHENTICATION">Authentication</option>
              </select>
            </div>
            <div className="form-row">
              <label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="DRAFT">Draft</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="PAUSED">Paused</option>
              </select>
            </div>
            <div className="form-row">
              <label>Header</label>
              <select
                value={form.headerType}
                onChange={(e) => setForm({ ...form, headerType: e.target.value as WhatsAppTemplate['headerType'] })}
              >
                <option value="NONE">None</option>
                <option value="TEXT">Text</option>
                <option value="IMAGE">Image</option>
                <option value="VIDEO">Video</option>
              </select>
            </div>
            {form.headerType === 'TEXT' ? (
              <div className="form-row">
                <label>Header text</label>
                <input value={form.headerText} onChange={(e) => setForm({ ...form, headerText: e.target.value })} />
              </div>
            ) : null}
            {form.headerType === 'IMAGE' || form.headerType === 'VIDEO' ? (
              <>
                <div className="form-row" style={{ gridColumn: '1 / -1' }}>
                  <label>Media URL</label>
                  <input
                    value={form.headerMediaUrl}
                    onChange={(e) => setForm({ ...form, headerMediaUrl: e.target.value })}
                    placeholder="https://… or upload below"
                  />
                </div>
                <div className="form-row" style={{ gridColumn: '1 / -1' }}>
                  <label>Upload {form.headerType === 'VIDEO' ? 'video' : 'image'}</label>
                  <input
                    type="file"
                    accept={form.headerType === 'VIDEO' ? 'video/mp4,video/webm' : 'image/*'}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </div>
              </>
            ) : null}
            <div className="form-row" style={{ gridColumn: '1 / -1' }}>
              <label>Body</label>
              <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={4} required />
            </div>
            <div className="form-row" style={{ gridColumn: '1 / -1' }}>
              <label>Footer</label>
              <input value={form.footer} onChange={(e) => setForm({ ...form, footer: e.target.value })} />
            </div>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title={viewing.name} onClose={() => setViewing(null)}>
          <StatusBadge status={viewing.status} />
          <p>{viewing.body}</p>
          {viewing.headerMediaUrl ? (
            viewing.headerType === 'VIDEO' ? (
              <video src={mediaUrl(viewing.headerMediaUrl)} controls style={{ width: '100%', borderRadius: 12 }} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(viewing.headerMediaUrl)} alt="" style={{ width: '100%', borderRadius: 12 }} />
            )
          ) : null}
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete template"
          message={`Delete ${deleting.name}? Campaigns that used it keep their history.`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            whatsappClient
              .removeTemplate(deleting.id)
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
