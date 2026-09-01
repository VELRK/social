'use client';

import { useEffect, useState } from 'react';
import { whatsappClient, type WhatsAppConversion } from '@/lib/api/whatsapp';
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui/primitives';

export default function WhatsAppConversionsPage() {
  const [rows, setRows] = useState<WhatsAppConversion[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await whatsappClient.conversions({ page, pageSize: 20 });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversions');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  return (
    <div>
      <PageHeader
        title="Conversions"
        description="Stored from the Meta webhook and payment-link checkout. A future MCP tool can read this table without calling Meta again."
      />
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No conversions yet" hint="Run a campaign or complete a payment link checkout." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Source</th>
                <th>Phone</th>
                <th>Key</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <StatusBadge status={row.type} />
                  </td>
                  <td>{row.source}</td>
                  <td>{row.phone ?? '—'}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{row.eventKey}</td>
                  <td>{new Date(row.occurredAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{total} conversions</span>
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
    </div>
  );
}
