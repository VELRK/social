'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { invoicesClient, type InvoiceRow } from '@/lib/api/billing';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  PermissionGate,
  StatusBadge,
} from '@/components/ui/primitives';
import { ConfirmModal } from '@/components/ui/overlays';

export default function BillingPage() {
  const { can, session } = useAuth();
  const isPlatform = Boolean(session?.tenant.isPlatform);
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState<InvoiceRow | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await invoicesClient.list({
        page,
        pageSize: 20,
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load invoices');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  return (
    <div>
      <PageHeader
        title="Billing"
        description={isPlatform ? 'SaaS invoices across businesses' : 'Invoices for your subscription'}
      />
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search invoice number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
          />
        </label>
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">All statuses</option>
          <option value="OPEN">Open</option>
          <option value="PAID">Paid</option>
          <option value="VOID">Void</option>
          <option value="DRAFT">Draft</option>
        </select>
        <button className="btn" type="button" onClick={() => void load()}>
          Search
        </button>
      </div>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No invoices" hint="Invoices are created when a paid plan is assigned." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                {isPlatform ? <th>Business</th> : null}
                <th>Plan</th>
                <th>Amount</th>
                <th>Due</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.invoiceNumber}</td>
                  {isPlatform ? <td>{row.tenant?.name ?? '—'}</td> : null}
                  <td>{row.subscription?.plan?.name ?? '—'}</td>
                  <td>
                    ₹{row.amount} {row.currency}
                  </td>
                  <td>{new Date(row.dueAt).toLocaleDateString()}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>
                    {row.status === 'OPEN' ? (
                      <PermissionGate permission="billing.create" can={can}>
                        <button className="btn" type="button" onClick={() => setPaying(row)}>
                          Mark paid
                        </button>
                      </PermissionGate>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{total} invoices</span>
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

      {paying ? (
        <ConfirmModal
          title="Mark invoice paid"
          message={`Record payment for ${paying.invoiceNumber} (₹${paying.amount})?`}
          confirmLabel="Mark paid"
          danger={false}
          busy={busy}
          onCancel={() => setPaying(null)}
          onConfirm={() => {
            setBusy(true);
            invoicesClient
              .pay(paying.id)
              .then(() => {
                setPaying(null);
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
