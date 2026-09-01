'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { whatsappClient, type WhatsAppCampaign } from '@/lib/api/whatsapp';
import { ErrorState, LoadingState, PageHeader, PermissionGate, StatusBadge } from '@/components/ui/primitives';
import { useAuth } from '@/lib/auth/auth-context';

export default function WhatsAppCampaignDetailPage() {
  const { can } = useAuth();
  const params = useParams<{ id: string }>();
  const [row, setRow] = useState<WhatsAppCampaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await whatsappClient.getCampaign(params.id);
      setRow(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campaign');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await whatsappClient.runCampaign(params.id);
      setRow(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Run failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={row?.name ?? 'Campaign'}
        description="Recipients, send results, and conversions captured from the Meta webhook"
        actions={
          <>
            <Link className="btn" href="/app/whatsapp/campaigns">
              Back
            </Link>
            {row && (row.status === 'DRAFT' || row.status === 'FAILED') ? (
              <PermissionGate permission="whatsapp.send" can={can}>
                <button className="btn btn-primary" type="button" onClick={() => void run()} disabled={busy}>
                  {busy ? 'Sending…' : 'Run campaign'}
                </button>
              </PermissionGate>
            ) : null}
          </>
        }
      />
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {row ? (
        <>
          <div className="kpi-grid" style={{ marginBottom: 16 }}>
            <Kpi label="Recipients" value={row.totalRecipients} />
            <Kpi label="Sent" value={row.sentCount} />
            <Kpi label="Failed" value={row.failedCount} />
            <Kpi label="Conversions" value={row.conversionCount} />
          </div>
          <section className="card card-body" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <StatusBadge status={row.status} />
              <span>Template: {row.template?.name}</span>
              <span>Audience: {row.audience.replaceAll('_', ' ')}</span>
            </div>
            {row.lastError ? <p className="error">{row.lastError}</p> : null}
            {row.template?.body ? <p>{row.template.body}</p> : null}
          </section>
          <section className="card table-wrap" style={{ marginBottom: 16 }}>
            <div className="card-body">
              <h3 style={{ margin: 0 }}>Messages</h3>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Meta</th>
                </tr>
              </thead>
              <tbody>
                {(row.messages ?? []).map((msg) => (
                  <tr key={msg.id}>
                    <td>{msg.phone}</td>
                    <td>
                      <StatusBadge status={msg.status} />
                    </td>
                    <td>{msg.simulated ? 'Simulated' : msg.errorMessage || 'Cloud API'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(row.messages ?? []).length === 0 ? (
              <div className="card-body">No messages yet. Run the campaign to send.</div>
            ) : null}
          </section>
          <section className="card table-wrap">
            <div className="card-body">
              <h3 style={{ margin: 0 }}>Conversions</h3>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Source</th>
                  <th>Phone</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {(row.conversions ?? []).map((item) => (
                  <tr key={item.id}>
                    <td>{item.type}</td>
                    <td>{item.source}</td>
                    <td>{item.phone ?? '—'}</td>
                    <td>{new Date(item.occurredAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(row.conversions ?? []).length === 0 ? (
              <div className="card-body">Replies and payment-link checkouts will appear here for MCP later.</div>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="card card-body">
      <div className="muted">{label}</div>
      <strong style={{ fontSize: 24 }}>{value}</strong>
    </div>
  );
}
