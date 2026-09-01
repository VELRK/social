'use client';

import { useEffect, useState } from 'react';
import { settingsClient } from '@/lib/api/resources';
import { ErrorState, LoadingState, PageHeader, PermissionGate } from '@/components/ui/primitives';
import { useAuth } from '@/lib/auth/auth-context';
import { useToast } from '@/components/ui/toast';

type SettingRow = { groupKey: string; key: string; value: unknown };

type Field = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'boolean';
};

const GROUPS: { key: string; title: string; description: string; fields: Field[] }[] = [
  {
    key: 'store',
    title: 'Store',
    description: 'Currency, timezone, and legal identity',
    fields: [
      { key: 'currency', label: 'Currency code', type: 'text' },
      { key: 'timezone', label: 'Timezone', type: 'text' },
      { key: 'legalName', label: 'Legal name', type: 'text' },
      { key: 'supportEmail', label: 'Support email', type: 'text' },
    ],
  },
  {
    key: 'tax',
    title: 'Tax',
    description: 'Default tax treatment for this business',
    fields: [
      { key: 'gstin', label: 'GSTIN', type: 'text' },
      { key: 'defaultRate', label: 'Default tax rate %', type: 'number' },
      { key: 'inclusive', label: 'Prices include tax', type: 'boolean' },
    ],
  },
  {
    key: 'invoice',
    title: 'Invoice',
    description: 'Invoice numbering and footer',
    fields: [
      { key: 'prefix', label: 'Invoice prefix', type: 'text' },
      { key: 'footer', label: 'Invoice footer', type: 'textarea' },
    ],
  },
  {
    key: 'order',
    title: 'Orders',
    description: 'Checkout and fulfillment defaults',
    fields: [
      { key: 'autoConfirm', label: 'Auto-confirm paid orders', type: 'boolean' },
    ],
  },
];

function unwrapValue(value: unknown): string | boolean | number {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if ('value' in obj) return unwrapValue(obj.value);
    if ('code' in obj) return unwrapValue(obj.code);
  }
  if (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') {
    return value;
  }
  return '';
}

function readField(rows: SettingRow[], groupKey: string, key: string, type: Field['type']) {
  const row = rows.find((r) => r.groupKey === groupKey && r.key === key);
  const value = row ? unwrapValue(row.value) : '';
  if (type === 'boolean') return value === true || value === 'true';
  if (type === 'number') return value === '' ? '' : String(value);
  return String(value ?? '');
}

function payloadFor(field: Field, raw: string | boolean) {
  if (field.type === 'boolean') return { value: Boolean(raw) };
  if (field.type === 'number') return { value: raw === '' ? null : Number(raw) };
  if (field.key === 'currency') return { code: String(raw || 'INR') };
  return { value: String(raw) };
}

export default function SettingsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState<SettingRow[]>([]);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await settingsClient.list();
      setRows(res.data);
      const next: Record<string, string | boolean> = {};
      for (const group of GROUPS) {
        for (const field of group.fields) {
          next[`${group.key}.${field.key}`] = readField(res.data, group.key, field.key, field.type);
        }
      }
      setForm(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load settings');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveGroup(groupKey: string) {
    const group = GROUPS.find((g) => g.key === groupKey);
    if (!group) return;
    setBusy(groupKey);
    try {
      for (const field of group.fields) {
        const raw = form[`${groupKey}.${field.key}`];
        await settingsClient.save({
          groupKey,
          key: field.key,
          value: payloadFor(field, raw),
        });
      }
      toast(`${group.title} settings saved`);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title="Settings" description="Store, tax, invoice, and order configuration" />
      <div className="settings-grid">
        {GROUPS.map((group) => (
          <section className="card card-body" key={group.key}>
            <h3 style={{ marginTop: 0 }}>{group.title}</h3>
            <p style={{ color: 'var(--text-muted)', marginTop: 0 }}>{group.description}</p>
            <div className="form-grid">
              {group.fields.map((field) => {
                const name = `${group.key}.${field.key}`;
                const value = form[name];
                return (
                  <div className="form-row" key={name}>
                    {field.type === 'boolean' ? (
                      <label className="check-row">
                        <input
                          type="checkbox"
                          checked={Boolean(value)}
                          onChange={(e) => setForm((prev) => ({ ...prev, [name]: e.target.checked }))}
                        />
                        {field.label}
                      </label>
                    ) : field.type === 'textarea' ? (
                      <>
                        <label>{field.label}</label>
                        <textarea
                          rows={3}
                          value={String(value ?? '')}
                          onChange={(e) => setForm((prev) => ({ ...prev, [name]: e.target.value }))}
                        />
                      </>
                    ) : (
                      <>
                        <label>{field.label}</label>
                        <input
                          type={field.type === 'number' ? 'number' : 'text'}
                          value={String(value ?? '')}
                          onChange={(e) => setForm((prev) => ({ ...prev, [name]: e.target.value }))}
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <PermissionGate permission="settings.update" can={can}>
              <button
                className="btn btn-primary"
                type="button"
                disabled={busy === group.key}
                onClick={() => void saveGroup(group.key)}
                style={{ marginTop: 12 }}
              >
                {busy === group.key ? 'Saving…' : `Save ${group.title.toLowerCase()}`}
              </button>
            </PermissionGate>
          </section>
        ))}
      </div>
    </div>
  );
}
