'use client';

import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { attributeClient, type AttributeRow } from '@/lib/api/catalog';
import {
  EmptyState,
  ErrorState,
  IconTip,
  LoadingState,
  PageHeader,
  PermissionGate,
} from '@/components/ui/primitives';
import { ConfirmModal, FormModal, ViewDrawer } from '@/components/ui/overlays';

export default function AttributesPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<AttributeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<AttributeRow> | null>(null);
  const [valuesFor, setValuesFor] = useState<AttributeRow | null>(null);
  const [deleting, setDeleting] = useState<AttributeRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', dataType: 'SELECT', isVariant: false });
  const [value, setValue] = useState('');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await attributeClient.list({ page: 1, pageSize: 100 });
      setRows(res.data.items);
      if (valuesFor) {
        setValuesFor(res.data.items.find((row) => row.id === valuesFor.id) ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attributes');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    setBusy(true);
    try {
      if (editing?.id) await attributeClient.update(editing.id, { name: form.name, dataType: form.dataType, isVariant: form.isVariant });
      else await attributeClient.create(form);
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
        title="Attributes"
        description="Dynamic product options such as color, size, and material"
        actions={
          <PermissionGate permission="attributes.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm({ name: '', code: '', dataType: 'SELECT', isVariant: false });
                setEditing({});
              }}
            >
              <Plus size={16} /> Add attribute
            </button>
          </PermissionGate>
        }
      />
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No attributes yet" hint="Add Color and Size before creating variable products." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Type</th>
                <th>Variant</th>
                <th>Values</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.code}</td>
                  <td>{row.dataType}</td>
                  <td>{row.isVariant ? 'Yes' : 'No'}</td>
                  <td>{row.values.map((v) => v.value).join(', ') || '—'}</td>
                  <td>
                    <div className="row-actions">
                      <PermissionGate permission="attributes.update" can={can}>
                        <IconTip label="Values">
                          <button className="btn" type="button" onClick={() => setValuesFor(row)}>
                            Values
                          </button>
                        </IconTip>
                        <IconTip label="Edit">
                          <button
                            className="btn btn-icon"
                            type="button"
                            onClick={() => {
                              setForm({
                                name: row.name,
                                code: row.code,
                                dataType: row.dataType,
                                isVariant: row.isVariant,
                              });
                              setEditing(row);
                            }}
                          >
                            <Pencil size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="attributes.delete" can={can}>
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
        </div>
      ) : null}

      {editing ? (
        <FormModal title={editing.id ? 'Edit attribute' : 'Add attribute'} onCancel={() => setEditing(null)} onSubmit={() => void save()} busy={busy}>
          <div className="form-grid">
            <div className="form-row">
              <label>Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            {!editing.id ? (
              <div className="form-row">
                <label>Code</label>
                <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="color" />
              </div>
            ) : null}
            <div className="form-row">
              <label>Data type</label>
              <select value={form.dataType} onChange={(e) => setForm({ ...form, dataType: e.target.value })}>
                <option value="SELECT">Select</option>
                <option value="COLOR">Color</option>
                <option value="TEXT">Text</option>
                <option value="NUMBER">Number</option>
              </select>
            </div>
            <label className="check-row">
              <input
                type="checkbox"
                checked={form.isVariant}
                onChange={(e) => setForm({ ...form, isVariant: e.target.checked })}
              />
              Use for variants (e.g. Color / Size)
            </label>
          </div>
        </FormModal>
      ) : null}

      {valuesFor ? (
        <ViewDrawer title={`${valuesFor.name} values`} onClose={() => setValuesFor(null)}>
          <ul>
            {valuesFor.values.map((item) => (
              <li key={item.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span>{item.value}</span>
                <PermissionGate permission="attributes.update" can={can}>
                  <button
                    className="btn btn-icon"
                    type="button"
                    onClick={() =>
                      attributeClient
                        .removeValue(valuesFor.id, item.id)
                        .then(() => load())
                        .catch((err: Error) => setError(err.message))
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </PermissionGate>
              </li>
            ))}
          </ul>
          <div className="form-row">
            <label>New value</label>
            <input value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <button
            className="btn btn-primary"
            type="button"
            style={{ marginTop: 12 }}
            disabled={!value}
            onClick={() =>
              attributeClient
                .addValue(valuesFor.id, { value })
                .then(() => {
                  setValue('');
                  return load();
                })
                .catch((err: Error) => setError(err.message))
            }
          >
            Add value
          </button>
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete attribute"
          message={`Delete ${deleting.name}?`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            attributeClient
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
