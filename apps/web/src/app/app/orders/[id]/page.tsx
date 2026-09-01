'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { orderClient, type AddressSnapshot, type OrderRow } from '@/lib/api/commerce';
import { ConfirmModal } from '@/components/ui/overlays';
import { ErrorState, LoadingState, PageHeader, PermissionGate, StatusBadge } from '@/components/ui/primitives';

function formatAddress(addr?: AddressSnapshot) {
  if (!addr) return '—';
  return [addr.name, addr.line1, addr.line2, addr.city, addr.state, addr.postalCode, addr.country].filter(Boolean).join(', ');
}

export default function OrderDetailPage() {
  const { can } = useAuth();
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState('');
  const [shipForm, setShipForm] = useState({ trackingNumber: '', carrier: '' });
  const [confirm, setConfirm] = useState<{ title: string; message: string; action: () => Promise<unknown> } | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await orderClient.get(params.id);
      setOrder(res.data);
      setNotes(res.data.notes ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = (await action()) as { data: OrderRow };
      if (res?.data) setOrder(res.data);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  if (loading) return <LoadingState />;
  if (error && !order) return <ErrorState message={error} />;
  if (!order) return <EmptyMissing />;

  const status = order.orderStatus;

  return (
    <div>
      <PageHeader
        title={order.orderNumber}
        description="Order header, customer, items, payment, shipping, and timeline"
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link className="btn" href="/app/orders">
              Back to orders
            </Link>
            {status === 'PENDING' || status === 'CONFIRMED' ? (
              <PermissionGate permission="orders.approve" can={can}>
                <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void run(() => orderClient.approve(order.id))}>
                  Approve
                </button>
              </PermissionGate>
            ) : null}
            {status === 'PROCESSING' ? (
              <PermissionGate permission="orders.pack" can={can}>
                <button className="btn" type="button" disabled={busy} onClick={() => void run(() => orderClient.pack(order.id))}>
                  Pack
                </button>
              </PermissionGate>
            ) : null}
            {status === 'PACKED' ? (
              <PermissionGate permission="orders.ship" can={can}>
                <button
                  className="btn"
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => orderClient.ship(order.id, shipForm))}
                >
                  Ship
                </button>
              </PermissionGate>
            ) : null}
            {status === 'SHIPPED' || status === 'OUT_FOR_DELIVERY' ? (
              <PermissionGate permission="orders.deliver" can={can}>
                <button className="btn" type="button" disabled={busy} onClick={() => void run(() => orderClient.deliver(order.id))}>
                  Deliver
                </button>
              </PermissionGate>
            ) : null}
            {['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED'].includes(status) ? (
              <PermissionGate permission="orders.cancel" can={can}>
                <button
                  className="btn btn-danger"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setConfirm({
                      title: 'Cancel order',
                      message: `Cancel ${order.orderNumber}? Stock will be restocked.`,
                      action: () => orderClient.cancel(order.id, 'Cancelled from admin'),
                    })
                  }
                >
                  Cancel
                </button>
              </PermissionGate>
            ) : null}
            {status === 'DELIVERED' ? (
              <PermissionGate permission="orders.update" can={can}>
                <button className="btn" type="button" disabled={busy} onClick={() => void run(() => orderClient.returnRequest(order.id))}>
                  Request return
                </button>
              </PermissionGate>
            ) : null}
            {status === 'RETURN_REQUESTED' ? (
              <PermissionGate permission="orders.update" can={can}>
                <button className="btn" type="button" disabled={busy} onClick={() => void run(() => orderClient.completeReturn(order.id))}>
                  Complete return
                </button>
              </PermissionGate>
            ) : null}
            {status === 'RETURNED' || status === 'DELIVERED' ? (
              <PermissionGate permission="orders.refund" can={can}>
                <button className="btn" type="button" disabled={busy} onClick={() => void run(() => orderClient.refund(order.id))}>
                  Refund
                </button>
              </PermissionGate>
            ) : null}
          </div>
        }
      />
      {error ? <ErrorState message={error} /> : null}
      <div className="grid-cards">
        <div className="card stat">
          <h3>Status</h3>
          <StatusBadge status={order.orderStatus} />
        </div>
        <div className="card stat">
          <h3>Payment</h3>
          <StatusBadge status={order.paymentStatus} />
          <div style={{ marginTop: 8 }}>{order.paymentMethod}</div>
        </div>
        <div className="card stat">
          <h3>Total</h3>
          <strong>₹{order.total}</strong>
        </div>
      </div>
      <div className="detail-grid">
        <div>
          <div className="card" style={{ padding: 18, marginBottom: 14 }}>
            <h3>Items</h3>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {(order.items ?? []).map((item) => (
                  <tr key={item.id}>
                    <td>{item.productName}</td>
                    <td>{item.sku}</td>
                    <td>{item.quantity}</td>
                    <td>₹{item.unitPrice}</td>
                    <td>₹{item.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card" style={{ padding: 18, marginBottom: 14 }}>
            <h3>Timeline</h3>
            <ol className="timeline">
              {(order.events ?? []).map((event) => (
                <li key={event.id}>
                  <strong>{event.toStatus.replaceAll('_', ' ')}</strong>
                  {event.fromStatus ? ` from ${event.fromStatus.replaceAll('_', ' ')}` : ''}
                  <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    {new Date(event.createdAt).toLocaleString()}
                    {event.note ? ` · ${event.note}` : ''}
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="card" style={{ padding: 18 }}>
            <h3>Notes</h3>
            <div className="form-row">
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <PermissionGate permission="orders.update" can={can}>
              <button className="btn" type="button" disabled={busy} onClick={() => void run(() => orderClient.update(order.id, { notes }))}>
                Save notes
              </button>
            </PermissionGate>
          </div>
        </div>
        <div>
          <div className="card" style={{ padding: 18, marginBottom: 14 }}>
            <h3>Customer</h3>
            <p>
              <strong>{order.customer?.name}</strong>
            </p>
            <p>{order.customer?.email ?? '—'}</p>
            <p>{order.customer?.phone ?? '—'}</p>
            {order.customer?.id ? (
              <Link href="/app/customers" className="btn">
                Open customers
              </Link>
            ) : null}
          </div>
          <div className="card" style={{ padding: 18, marginBottom: 14 }}>
            <h3>Pricing</h3>
            <p>Subtotal ₹{order.subtotal}</p>
            <p>Discount ₹{order.discount}{order.coupon ? ` (${order.coupon.code})` : ''}</p>
            <p>Tax ₹{order.tax}</p>
            <p>Shipping ₹{order.shippingFee}</p>
            <p>
              <strong>Total ₹{order.total}</strong>
            </p>
          </div>
          <div className="card" style={{ padding: 18, marginBottom: 14 }}>
            <h3>Payment</h3>
            {(order.payments ?? []).length === 0 ? <p>No payments recorded.</p> : null}
            {(order.payments ?? []).map((p) => (
              <p key={p.id}>
                {p.method} · ₹{p.amount} · <StatusBadge status={p.status} />
              </p>
            ))}
          </div>
          <div className="card" style={{ padding: 18 }}>
            <h3>Shipping</h3>
            <p>{order.shippingMethod?.name ?? 'No method'}</p>
            <p>{formatAddress(order.shippingAddress)}</p>
            {(order.shipments ?? []).map((s) => (
              <p key={s.id}>
                <StatusBadge status={s.status} />
                {s.trackingNumber ? ` · ${s.trackingNumber}` : ''}
                {s.carrier ? ` · ${s.carrier}` : ''}
              </p>
            ))}
            {status === 'PACKED' ? (
              <div className="form-grid" style={{ marginTop: 12 }}>
                <div className="form-row">
                  <label>Carrier</label>
                  <input value={shipForm.carrier} onChange={(e) => setShipForm({ ...shipForm, carrier: e.target.value })} />
                </div>
                <div className="form-row">
                  <label>Tracking number</label>
                  <input
                    value={shipForm.trackingNumber}
                    onChange={(e) => setShipForm({ ...shipForm, trackingNumber: e.target.value })}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {confirm ? (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          confirmLabel="Confirm"
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => void run(confirm.action)}
        />
      ) : null}
    </div>
  );
}

function EmptyMissing() {
  return <ErrorState message="Order not found" />;
}
