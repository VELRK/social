'use client';

import { useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { customerClient, type CustomerAddress, type CustomerRow } from '@/lib/api/commerce';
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

const emptyForm = {
  name: '',
  customerCode: '',
  email: '',
  phone: '',
  groupName: '',
  notes: '',
  status: 'ACTIVE',
};

const emptyAddress = {
  label: 'Home',
  name: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'IN',
  isDefaultShipping: true,
  isDefaultBilling: true,
};

export default function CustomersPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<CustomerRow> | null>(null);
  const [viewing, setViewing] = useState<CustomerRow | null>(null);
  const [deleting, setDeleting] = useState<CustomerRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [addressForm, setAddressForm] = useState(emptyAddress);
  const [showAddress, setShowAddress] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await customerClient.list({
        page,
        pageSize: 20,
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customers');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  async function openView(row: CustomerRow) {
    try {
      const res = await customerClient.get(row.id);
      setViewing(res.data);
      setShowAddress(false);
      setAddressForm({ ...emptyAddress, name: res.data.name, phone: res.data.phone ?? '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer');
    }
  }

  async function save() {
    setBusy(true);
    try {
      const body = {
        name: form.name,
        customerCode: form.customerCode || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
        groupName: form.groupName || undefined,
        notes: form.notes || undefined,
        status: form.status,
      };
      if (editing?.id) await customerClient.update(editing.id, body);
      else await customerClient.create(body);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function saveAddress() {
    if (!viewing) return;
    setBusy(true);
    try {
      await customerClient.addAddress(viewing.id, addressForm);
      const res = await customerClient.get(viewing.id);
      setViewing(res.data);
      setShowAddress(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add address');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Accounts, addresses, and purchase history for this business"
        actions={
          <PermissionGate permission="customers.create" can={can}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setForm(emptyForm);
                setEditing({});
              }}
            >
              <Plus size={16} /> Add customer
            </button>
          </PermissionGate>
        }
      />
      <FilterBar>
        <SearchBar
          placeholder="Search name, email, phone, code"
          value={search}
          onChange={setSearch}
          onSubmit={() => void load()}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <button className="btn" type="button" onClick={() => void load()}>
          Search
        </button>
      </FilterBar>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No customers found" hint="Create a customer or adjust filters." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Contact</th>
                <th>Group</th>
                <th>Purchases</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{row.customerCode}</div>
                  </td>
                  <td>
                    {row.email ?? '—'}
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{row.phone ?? ''}</div>
                  </td>
                  <td>{row.groupName ?? '—'}</td>
                  <td>₹{row.totalPurchases}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <IconTip label="View">
                        <button className="btn btn-icon" type="button" onClick={() => void openView(row)}>
                          <Eye size={16} />
                        </button>
                      </IconTip>
                      <PermissionGate permission="customers.update" can={can}>
                        <IconTip label="Edit">
                          <button
                            className="btn btn-icon"
                            type="button"
                            onClick={() => {
                              setForm({
                                name: row.name,
                                customerCode: row.customerCode,
                                email: row.email ?? '',
                                phone: row.phone ?? '',
                                groupName: row.groupName ?? '',
                                notes: row.notes ?? '',
                                status: row.status,
                              });
                              setEditing(row);
                            }}
                          >
                            <Pencil size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="customers.delete" can={can}>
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
          <Pagination page={page} total={total} onPageChange={setPage} label={`${total} customers`} />
        </div>
      ) : null}

      {editing ? (
        <FormModal
          title={editing.id ? 'Edit customer' : 'Add customer'}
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
              <label>Customer code</label>
              <input
                value={form.customerCode}
                onChange={(e) => setForm({ ...form, customerCode: e.target.value })}
                disabled={Boolean(editing.id)}
                placeholder="Auto if empty"
              />
            </div>
            <div className="form-row">
              <label>Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Group</label>
              <input value={form.groupName} onChange={(e) => setForm({ ...form, groupName: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div className="form-row">
              <label>Notes</label>
              <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
        </FormModal>
      ) : null}

      {viewing ? (
        <ViewDrawer title={viewing.name} onClose={() => setViewing(null)}>
          <p>
            {viewing.customerCode} · <StatusBadge status={viewing.status} />
          </p>
          <p>
            {viewing.email ?? 'No email'} · {viewing.phone ?? 'No phone'}
          </p>
          <p>
            Purchases ₹{viewing.totalPurchases} · Outstanding ₹{viewing.outstandingBalance}
          </p>
          <p>Orders: {viewing._count?.orders ?? 0}</p>
          {viewing.notes ? <p>{viewing.notes}</p> : null}
          <h3>Addresses</h3>
          {(viewing.addresses ?? []).length === 0 ? <p>No addresses yet.</p> : null}
          {(viewing.addresses ?? []).map((addr: CustomerAddress) => (
            <div key={addr.id} className="card" style={{ padding: 12, marginBottom: 8 }}>
              <strong>{addr.label}</strong>
              {addr.isDefaultShipping ? ' · Shipping' : ''}
              {addr.isDefaultBilling ? ' · Billing' : ''}
              <div>
                {addr.line1}, {addr.city}, {addr.state} {addr.postalCode}
              </div>
              <PermissionGate permission="customers.update" can={can}>
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    customerClient
                      .removeAddress(viewing.id, addr.id)
                      .then(() => customerClient.get(viewing.id))
                      .then((res) => setViewing(res.data))
                      .catch((err: Error) => setError(err.message));
                  }}
                >
                  Remove
                </button>
              </PermissionGate>
            </div>
          ))}
          <PermissionGate permission="customers.update" can={can}>
            {showAddress ? (
              <div className="form-grid" style={{ marginTop: 12 }}>
                <div className="form-row">
                  <label>Label</label>
                  <input value={addressForm.label} onChange={(e) => setAddressForm({ ...addressForm, label: e.target.value })} />
                </div>
                <div className="form-row">
                  <label>Name</label>
                  <input value={addressForm.name} onChange={(e) => setAddressForm({ ...addressForm, name: e.target.value })} />
                </div>
                <div className="form-row">
                  <label>Line 1</label>
                  <input value={addressForm.line1} onChange={(e) => setAddressForm({ ...addressForm, line1: e.target.value })} />
                </div>
                <div className="form-row">
                  <label>City</label>
                  <input value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} />
                </div>
                <div className="form-row">
                  <label>State</label>
                  <input value={addressForm.state} onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })} />
                </div>
                <div className="form-row">
                  <label>Postal code</label>
                  <input
                    value={addressForm.postalCode}
                    onChange={(e) => setAddressForm({ ...addressForm, postalCode: e.target.value })}
                  />
                </div>
                <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void saveAddress()}>
                  Save address
                </button>
              </div>
            ) : (
              <button className="btn" type="button" onClick={() => setShowAddress(true)}>
                Add address
              </button>
            )}
          </PermissionGate>
          <h3>Wishlist</h3>
          {(viewing.wishlist ?? []).length === 0 ? <p>No wishlist items.</p> : null}
          {(viewing.wishlist ?? []).map((item) => (
            <p key={item.id}>
              {item.product?.name ?? item.productId}
              {item.variant?.sku ? ` · ${item.variant.sku}` : ''}
            </p>
          ))}
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete customer"
          message={`Hide ${deleting.name}? Customers with orders cannot be deleted.`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            customerClient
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
