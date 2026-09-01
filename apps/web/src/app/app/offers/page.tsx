'use client';

import { useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { offerClient, type OfferRow } from '@/lib/api/commerce';
import { categoryClient, productClient, type CategoryRow, type ProductRow } from '@/lib/api/catalog';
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
  type: 'PERCENT_OFF',
  value: '5',
  buyQty: '1',
  getQty: '1',
  productId: '',
  categoryId: '',
  isActive: true,
};

export default function OffersPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<OfferRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<OfferRow> | null>(null);
  const [viewing, setViewing] = useState<OfferRow | null>(null);
  const [deleting, setDeleting] = useState<OfferRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await offerClient.list({ page, pageSize: 20, search: search || undefined });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load offers');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    productClient.list({ page: 1, pageSize: 100 }).then((res) => setProducts(res.data.items)).catch(() => undefined);
    categoryClient.list({ page: 1, pageSize: 100 }).then((res) => setCategories(res.data.items)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  async function save() {
    setBusy(true);
    try {
      const body = {
        name: form.name,
        type: form.type,
        value: Number(form.value),
        buyQty: form.type === 'BOGO' ? Number(form.buyQty) : undefined,
        getQty: form.type === 'BOGO' ? Number(form.getQty) : undefined,
        productId: form.productId || undefined,
        categoryId: form.categoryId || undefined,
        isActive: form.isActive,
      };
      if (editing?.id) await offerClient.update(editing.id, body);
      else await offerClient.create(body);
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
        title="Offers"
        description="BOGO, percent off, flat off, first-order, and festival promotions"
        actions={
          <PermissionGate permission="offers.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm(emptyForm);
                setEditing({});
              }}
            >
              <Plus size={16} /> Add offer
            </button>
          </PermissionGate>
        }
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search offers"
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
        <EmptyState title="No offers found" hint="Create an offer to apply automatically at checkout." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Offer</th>
                <th>Type</th>
                <th>Value</th>
                <th>Scope</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.type}</td>
                  <td>{row.value}</td>
                  <td>{row.product?.name ?? row.category?.name ?? 'All'}</td>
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
                      <PermissionGate permission="offers.update" can={can}>
                        <IconTip label="Edit">
                          <button
                            className="btn btn-icon"
                            type="button"
                            onClick={() => {
                              setForm({
                                name: row.name,
                                type: row.type,
                                value: row.value,
                                buyQty: String(row.buyQty ?? 1),
                                getQty: String(row.getQty ?? 1),
                                productId: row.productId ?? '',
                                categoryId: row.categoryId ?? '',
                                isActive: row.isActive,
                              });
                              setEditing(row);
                            }}
                          >
                            <Pencil size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="offers.delete" can={can}>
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
            <span>{total} offers</span>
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
        <FormModal title={editing.id ? 'Edit offer' : 'Add offer'} onCancel={() => setEditing(null)} onSubmit={() => void save()} busy={busy}>
          <div className="form-grid">
            <div className="form-row">
              <label>Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-row">
              <label>Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="PERCENT_OFF">Percent off</option>
                <option value="FLAT_OFF">Flat off</option>
                <option value="BOGO">BOGO</option>
                <option value="FIRST_ORDER">First order</option>
                <option value="FESTIVAL">Festival</option>
              </select>
            </div>
            <div className="form-row">
              <label>Value</label>
              <input value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
            </div>
            {form.type === 'BOGO' ? (
              <div className="form-grid two">
                <div className="form-row">
                  <label>Buy qty</label>
                  <input value={form.buyQty} onChange={(e) => setForm({ ...form, buyQty: e.target.value })} />
                </div>
                <div className="form-row">
                  <label>Get qty</label>
                  <input value={form.getQty} onChange={(e) => setForm({ ...form, getQty: e.target.value })} />
                </div>
              </div>
            ) : null}
            <div className="form-row">
              <label>Product</label>
              <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
                <option value="">Any product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>Category</label>
              <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Any category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Active
            </label>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title={viewing.name} onClose={() => setViewing(null)}>
          <p>{viewing.type}</p>
          <p>Value {viewing.value}</p>
          <p>Scope: {viewing.product?.name ?? viewing.category?.name ?? 'All catalog'}</p>
          <StatusBadge status={viewing.isActive ? 'ACTIVE' : 'INACTIVE'} />
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete offer"
          message={`Deactivate ${deleting.name}?`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            offerClient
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
