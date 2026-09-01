'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { whatsappClient, type WhatsAppCampaign, type WhatsAppTemplate } from '@/lib/api/whatsapp';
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

const emptyForm = {
  name: '',
  templateId: '',
  audience: 'WITH_PHONE',
  customPhones: '',
};

export default function WhatsAppCampaignsPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<WhatsAppCampaign[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<WhatsAppCampaign> | null>(null);
  const [deleting, setDeleting] = useState<WhatsAppCampaign | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [campaigns, tpls] = await Promise.all([
        whatsappClient.campaigns({ page, pageSize: 20, search: search || undefined }),
        whatsappClient.templates({ page: 1, pageSize: 100 }),
      ]);
      setRows(campaigns.data.items);
      setTotal(campaigns.data.meta.total);
      setTemplates(tpls.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campaigns');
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
        templateId: form.templateId,
        audience: form.audience,
        customPhones:
          form.audience === 'CUSTOM'
            ? form.customPhones
                .split(/[\n,]/)
                .map((v) => v.trim())
                .filter(Boolean)
            : undefined,
      };
      if (editing?.id) await whatsappClient.updateCampaign(editing.id, body);
      else await whatsappClient.createCampaign(body);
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
        title="Campaigns"
        description="Send a template to customers with phone numbers, then inspect delivery and replies"
        actions={
          <PermissionGate permission="whatsapp.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm({ ...emptyForm, templateId: templates[0]?.id ?? '' });
                setEditing({});
              }}
            >
              <Plus size={16} /> Add campaign
            </button>
          </PermissionGate>
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search campaigns"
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
        <EmptyState title="No campaigns" hint="Create a campaign, then open it to run and view details." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Template</th>
                <th>Sent</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                      {row.sentCount}/{row.totalRecipients} sent · {row.conversionCount} conversions
                    </div>
                  </td>
                  <td>{row.template?.name ?? row.templateId}</td>
                  <td>
                    {row.sentCount} sent / {row.failedCount} failed
                  </td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <IconTip label="Details">
                        <Link className="btn btn-icon" href={`/app/whatsapp/campaigns/${row.id}`}>
                          <Eye size={16} />
                        </Link>
                      </IconTip>
                      <PermissionGate permission="whatsapp.update" can={can}>
                        <IconTip label="Edit">
                          <button
                            className="btn btn-icon"
                            type="button"
                            onClick={() => {
                              setForm({
                                name: row.name,
                                templateId: row.templateId,
                                audience: row.audience,
                                customPhones: Array.isArray(row.customPhones) ? row.customPhones.join('\n') : '',
                              });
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
            <span>{total} campaigns</span>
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
          title={editing.id ? 'Edit campaign' : 'Add campaign'}
          onCancel={() => setEditing(null)}
          onSubmit={() => void save()}
          busy={busy}
        >
          <div className="form-grid">
            <div className="form-row">
              <label>Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-row">
              <label>Template</label>
              <select value={form.templateId} onChange={(e) => setForm({ ...form, templateId: e.target.value })} required>
                <option value="">Select</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.headerType})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>Audience</label>
              <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                <option value="WITH_PHONE">Customers with phone</option>
                <option value="ALL_CUSTOMERS">All active customers with phone</option>
                <option value="CUSTOM">Custom phone list</option>
              </select>
            </div>
            {form.audience === 'CUSTOM' ? (
              <div className="form-row">
                <label>Phone numbers</label>
                <textarea
                  value={form.customPhones}
                  onChange={(e) => setForm({ ...form, customPhones: e.target.value })}
                  rows={4}
                  placeholder="One per line"
                />
              </div>
            ) : null}
          </div>
        </FormModal>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete campaign"
          message={`Delete ${deleting.name}?`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            whatsappClient
              .removeCampaign(deleting.id)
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
