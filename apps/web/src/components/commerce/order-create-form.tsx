'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { customerClient, couponClient, orderClient, shippingClient, type CustomerRow, type ShippingMethodRow } from '@/lib/api/commerce';
import { productClient, type ProductRow } from '@/lib/api/catalog';
import { ErrorState, LoadingState, PageHeader, PermissionGate } from '@/components/ui/primitives';

type Line = { productId: string; productName: string; variantId: string; sku: string; quantity: number; price: string };

export function OrderCreateForm({
  compact,
  onCreated,
}: {
  compact?: boolean;
  onCreated?: (id: string) => void;
}) {
  const { can } = useAuth();
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [methods, setMethods] = useState<ShippingMethodRow[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [shippingMethodId, setShippingMethodId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [couponCode, setCouponCode] = useState('');
  const [notes, setNotes] = useState('');
  const [productId, setProductId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [variants, setVariants] = useState<{ id: string; sku: string; price: string; salePrice?: string | null; stock: number }[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      customerClient.list({ page: 1, pageSize: 100, status: 'ACTIVE' }),
      productClient.list({ page: 1, pageSize: 100, status: 'ACTIVE' }),
      shippingClient.list({ page: 1, pageSize: 50 }),
    ])
      .then(([c, p, s]) => {
        setCustomers(c.data.items);
        setProducts(p.data.items);
        setMethods(s.data.items);
        if (c.data.items[0]) setCustomerId(c.data.items[0].id);
        const standard = s.data.items.find((m) => m.code === 'STANDARD') ?? s.data.items[0];
        if (standard) setShippingMethodId(standard.id);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function onProductChange(id: string) {
    setProductId(id);
    setVariantId('');
    setVariants([]);
    if (!id) return;
    try {
      const res = await productClient.get(id);
      setVariants(res.data.variants);
      const def = res.data.variants.find((v) => v.isDefault) ?? res.data.variants[0];
      if (def) setVariantId(def.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load variants');
    }
  }

  function addLine() {
    const product = products.find((p) => p.id === productId);
    const variant = variants.find((v) => v.id === variantId);
    if (!product || !variant) return;
    setLines((prev) => {
      const existing = prev.find((l) => l.variantId === variant.id);
      if (existing) {
        return prev.map((l) => (l.variantId === variant.id ? { ...l, quantity: l.quantity + quantity } : l));
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          variantId: variant.id,
          sku: variant.sku,
          quantity,
          price: variant.salePrice && Number(variant.salePrice) > 0 ? variant.salePrice : variant.price,
        },
      ];
    });
  }

  async function previewCoupon() {
    if (!couponCode) {
      setPreview(null);
      return;
    }
    const subtotal = lines.reduce((sum, line) => sum + Number(line.price) * line.quantity, 0);
    try {
      const res = await couponClient.preview({
        code: couponCode,
        subtotal,
        customerId: customerId || undefined,
        productIds: lines.map((l) => l.productId),
      });
      setPreview(`Coupon ${res.data.code} saves ₹${res.data.discount}`);
      setError(null);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Coupon preview failed');
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await orderClient.create({
        customerId,
        items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        paymentMethod,
        shippingMethodId: shippingMethodId || undefined,
        couponCode: couponCode || undefined,
        notes: notes || undefined,
      });
      if (onCreated) onCreated(res.data.id);
      else router.push(`/app/orders/${res.data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create order');
    } finally {
      setBusy(false);
    }
  }

  if (!can('orders.create')) {
    return <ErrorState message="You do not have permission to create orders" />;
  }

  return (
    <div>
      {compact ? null : (
        <PageHeader title="Create order" description="Capture items, shipping, and payment in one transaction" />
      )}
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading ? (
        <div className="detail-grid">
          <div className={compact ? '' : 'card'} style={{ padding: compact ? 0 : 18 }}>
            <div className="form-grid">
              <div className="form-row">
                <label>Customer</label>
                <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
                  <option value="">Select customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.customerCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-grid two">
                <div className="form-row">
                  <label>Product</label>
                  <select value={productId} onChange={(e) => void onProductChange(e.target.value)}>
                    <option value="">Select product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-row">
                  <label>Variant</label>
                  <select value={variantId} onChange={(e) => setVariantId(e.target.value)}>
                    <option value="">Select variant</option>
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.sku} · ₹{v.salePrice && Number(v.salePrice) > 0 ? v.salePrice : v.price} · stock {v.stock}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-grid two">
                <div className="form-row">
                  <label>Quantity</label>
                  <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value) || 1)} />
                </div>
                <div className="form-row" style={{ justifyContent: 'end' }}>
                  <label>&nbsp;</label>
                  <button className="btn" type="button" onClick={addLine} disabled={!variantId}>
                    Add item
                  </button>
                </div>
              </div>
            </div>
            {lines.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>No items yet.</p> : null}
            {lines.length > 0 ? (
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.variantId}>
                      <td>
                        {line.productName}
                        <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{line.sku}</div>
                      </td>
                      <td>{line.quantity}</td>
                      <td>₹{line.price}</td>
                      <td>
                        <button className="btn" type="button" onClick={() => setLines((prev) => prev.filter((l) => l.variantId !== line.variantId))}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </div>
          <div className={compact ? '' : 'card'} style={{ padding: compact ? 0 : 18 }}>
            <div className="form-grid">
              <div className="form-row">
                <label>Shipping</label>
                <select value={shippingMethodId} onChange={(e) => setShippingMethodId(e.target.value)}>
                  <option value="">No shipping fee</option>
                  {methods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · ₹{m.rate}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label>Payment</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="COD">Cash on delivery</option>
                  <option value="MANUAL">Manual / recorded</option>
                  <option value="ONLINE">Online</option>
                </select>
              </div>
              <div className="form-row">
                <label>Coupon</label>
                <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="WELCOME10" />
                <button className="btn" type="button" onClick={() => void previewCoupon()}>
                  Preview
                </button>
                {preview ? <p>{preview}</p> : null}
              </div>
              <div className="form-row">
                <label>Notes</label>
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <PermissionGate permission="orders.create" can={can}>
                <button className="btn btn-primary" type="button" disabled={busy || !customerId || lines.length === 0} onClick={() => void submit()}>
                  {busy ? 'Creating…' : 'Place order'}
                </button>
              </PermissionGate>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
