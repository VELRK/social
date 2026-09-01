'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle } from 'lucide-react';
import { onboardingClient, type OnboardingStatus } from '@/lib/api/billing';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/primitives';

const stepHrefs: Record<string, string> = {
  plan: '/app/subscriptions',
  store: '/app/onboarding',
  categories: '/app/categories',
  products: '/app/products',
};

export default function OnboardingPage() {
  const [data, setData] = useState<OnboardingStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [store, setStore] = useState({ timezone: 'Asia/Kolkata', currency: 'INR', legalName: '', phone: '' });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await onboardingClient.status();
      setData(res.data);
      if (res.data.store) {
        setStore({
          timezone: res.data.store.timezone || 'Asia/Kolkata',
          currency: res.data.store.currency || 'INR',
          legalName: res.data.store.legalName ?? '',
          phone: res.data.store.phone ?? '',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load onboarding');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;
  if (!data) return <EmptyState title="Onboarding unavailable" />;
  if (data.kind === 'platform') {
    return (
      <div>
        <PageHeader title="Onboarding" description="Platform tenants do not use the business setup checklist." />
        <EmptyState title="Nothing to configure here" hint="Use Plans and Subscriptions to onboard businesses." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Get started"
        description={data.complete ? 'Your store setup is complete.' : 'Finish these steps to open the store.'}
      />
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 12 }}>
            {data.steps.map((step) => (
              <li key={step.key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {step.done ? <CheckCircle2 size={18} color="var(--success, #15803d)" /> : <Circle size={18} />}
                <div>
                  <strong>{step.label}</strong>
                  {!step.done && stepHrefs[step.key] && step.key !== 'store' ? (
                    <div>
                      <Link href={stepHrefs[step.key]}>Continue</Link>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="card">
        <form
          className="card-body form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            setBusy(true);
            onboardingClient
              .configureStore(store)
              .then(() => load())
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <h3 style={{ marginTop: 0 }}>Store details</h3>
          <div className="form-row">
            <label htmlFor="legalName">Legal name</label>
            <input id="legalName" value={store.legalName} onChange={(e) => setStore({ ...store, legalName: e.target.value })} />
          </div>
          <div className="form-row">
            <label htmlFor="phone">Phone</label>
            <input id="phone" value={store.phone} onChange={(e) => setStore({ ...store, phone: e.target.value })} />
          </div>
          <div className="form-row">
            <label htmlFor="timezone">Timezone</label>
            <input id="timezone" value={store.timezone} onChange={(e) => setStore({ ...store, timezone: e.target.value })} />
          </div>
          <div className="form-row">
            <label htmlFor="currency">Currency</label>
            <input id="currency" value={store.currency} onChange={(e) => setStore({ ...store, currency: e.target.value.toUpperCase() })} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save store'}
          </button>
        </form>
      </div>
    </div>
  );
}
