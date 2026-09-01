'use client';

import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { whatsappClient, type WhatsAppAccount } from '@/lib/api/whatsapp';
import { ErrorState, LoadingState, PageHeader, PermissionGate } from '@/components/ui/primitives';
import { useAuth } from '@/lib/auth/auth-context';

export default function WhatsAppConnectionPage() {
  const { can } = useAuth();
  const [account, setAccount] = useState<WhatsAppAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    businessDisplayName: '',
    phoneNumberId: '',
    wabaId: '',
    accessToken: '',
    verifyToken: '',
    appSecret: '',
  });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await whatsappClient.account();
      setAccount(res.data);
      setForm({
        businessDisplayName: res.data.businessDisplayName ?? '',
        phoneNumberId: res.data.phoneNumberId ?? '',
        wabaId: res.data.wabaId ?? '',
        accessToken: '',
        verifyToken: res.data.verifyToken,
        appSecret: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load WhatsApp connection');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await whatsappClient.saveAccount({
        businessDisplayName: form.businessDisplayName,
        phoneNumberId: form.phoneNumberId,
        wabaId: form.wabaId,
        verifyToken: form.verifyToken,
        accessToken: form.accessToken || undefined,
        appSecret: form.appSecret || undefined,
      });
      setAccount(res.data);
      setForm((f) => ({ ...f, accessToken: '', appSecret: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="WhatsApp Cloud API"
        description="Connect a Meta WhatsApp Business account. Templates and campaigns use this connection; missing tokens are simulated so you can still test."
      />
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {account ? (
        <div className="product-layout">
          <section className="card card-body">
            <h3 style={{ marginTop: 0 }}>Business connection</h3>
            <div className="form-grid two">
              <div className="form-row">
                <label>Display name</label>
                <input
                  value={form.businessDisplayName}
                  onChange={(e) => setForm({ ...form, businessDisplayName: e.target.value })}
                />
              </div>
              <div className="form-row">
                <label>Phone number ID</label>
                <input value={form.phoneNumberId} onChange={(e) => setForm({ ...form, phoneNumberId: e.target.value })} />
              </div>
              <div className="form-row">
                <label>WABA ID</label>
                <input value={form.wabaId} onChange={(e) => setForm({ ...form, wabaId: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Access token {account.hasAccessToken ? `(saved ${account.accessTokenMasked})` : ''}</label>
                <input
                  type="password"
                  value={form.accessToken}
                  onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
                  placeholder="Paste to replace"
                />
              </div>
              <div className="form-row">
                <label>Webhook verify token</label>
                <input value={form.verifyToken} onChange={(e) => setForm({ ...form, verifyToken: e.target.value })} />
              </div>
              <div className="form-row">
                <label>App secret {account.hasAppSecret ? `(saved ${account.appSecretMasked})` : ''}</label>
                <input
                  type="password"
                  value={form.appSecret}
                  onChange={(e) => setForm({ ...form, appSecret: e.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>
            <PermissionGate permission="whatsapp.update" can={can}>
              <button className="btn btn-primary" type="button" onClick={() => void save()} disabled={busy} style={{ marginTop: 12 }}>
                {busy ? 'Saving…' : 'Save connection'}
              </button>
            </PermissionGate>
          </section>
          <aside className="product-side">
            <section className="card card-body">
              <h3 style={{ marginTop: 0 }}>Status</h3>
              <p>{account.isConnected ? 'Connected' : 'Not connected — sends will be simulated'}</p>
              <p className="muted">Last webhook: {account.lastWebhookAt ? new Date(account.lastWebhookAt).toLocaleString() : 'Never'}</p>
            </section>
            <section className="card card-body">
              <h3 style={{ marginTop: 0 }}>Webhook & redirect URLs</h3>
              <p className="muted">Paste these into the Meta app. Incoming events are stored for conversions and a future MCP reader.</p>
              <CopyField label="Webhook URL" value={account.webhookUrl} />
              <CopyField label="OAuth redirect URL" value={account.oauthRedirectUrl} />
              <CopyField label="Verify token" value={account.verifyToken} />
            </section>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="form-row" style={{ marginBottom: 12 }}>
      <label>{label}</label>
      <div style={{ display: 'flex', gap: 8 }}>
        <input readOnly value={value} />
        <button className="btn btn-icon" type="button" onClick={() => void navigator.clipboard.writeText(value)} aria-label={`Copy ${label}`}>
          <Copy size={16} />
        </button>
      </div>
    </div>
  );
}
