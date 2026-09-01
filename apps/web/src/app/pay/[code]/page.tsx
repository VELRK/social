'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

type PayView = {
  code: string;
  title: string;
  amount: string;
  currency: string;
  status: string;
  provider: string;
  note?: string | null;
  product?: { name: string; shortDescription?: string | null } | null;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export default function PublicPayPage() {
  const params = useParams<{ code: string }>();
  const [row, setRow] = useState<PayView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({ customerName: '', phone: '' });

  useEffect(() => {
    fetch(`${API}/pay/${params.code}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.message ?? 'Link not found');
        setRow(json.data);
      })
      .catch((err: Error) => setError(err.message));
  }, [params.code]);

  async function checkout() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API}/pay/${params.code}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message ?? 'Checkout failed');
      setRow(json.data);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pay-page">
      <div className="card card-body pay-card">
        {error ? <p className="error">{error}</p> : null}
        {!row && !error ? <p>Loading payment link…</p> : null}
        {row ? (
          <>
            <p className="muted">Payment link</p>
            <h1>{row.title}</h1>
            {row.product?.shortDescription ? <p>{row.product.shortDescription}</p> : null}
            <p className="pay-amount">
              {row.currency} {row.amount}
            </p>
            <p className="muted">
              Status: {row.status.replaceAll('_', ' ')} · {row.provider}
            </p>
            {row.status === 'PAID' || done ? (
              <p>Payment recorded. Thank you.</p>
            ) : (
              <>
                <div className="form-row">
                  <label>Your name</label>
                  <input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
                </div>
                <div className="form-row">
                  <label>WhatsApp / phone</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <button className="btn btn-primary" type="button" onClick={() => void checkout()} disabled={busy}>
                  {busy ? 'Working…' : row.provider === 'MANUAL' || row.provider === 'COD' ? 'Confirm payment' : 'Continue to pay'}
                </button>
              </>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}
