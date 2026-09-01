'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  attributeClient,
  brandClient,
  categoryClient,
  inventoryClient,
  productClient,
  type AttributeRow,
  type BrandRow,
  type CategoryRow,
  type ProductDetail,
  type WarehouseRow,
} from '@/lib/api/catalog';
import { Package } from 'lucide-react';
import { ErrorState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import { ProductMediaPanel } from '@/components/catalog/product-media';
import { ProductPaymentLinks } from '@/components/catalog/product-payment-links';

type FormState = {
  name: string;
  productCode: string;
  sku: string;
  barcode: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  brandId: string;
  productType: 'SIMPLE' | 'VARIABLE';
  status: string;
  taxClass: string;
  price: string;
  salePrice: string;
  costPrice: string;
  initialStock: string;
  warehouseId: string;
  weight: string;
  length: string;
  width: string;
  height: string;
  seoTitle: string;
  seoDescription: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  isSpecialProduct: boolean;
  isHotSale: boolean;
};

const empty: FormState = {
  name: '',
  productCode: '',
  sku: '',
  barcode: '',
  shortDescription: '',
  description: '',
  categoryId: '',
  brandId: '',
  productType: 'SIMPLE',
  status: 'DRAFT',
  taxClass: '',
  price: '',
  salePrice: '',
  costPrice: '',
  initialStock: '',
  warehouseId: '',
  weight: '',
  length: '',
  width: '',
  height: '',
  seoTitle: '',
  seoDescription: '',
  isFeatured: false,
  isNewArrival: false,
  isSpecialProduct: false,
  isHotSale: false,
};

export function ProductEditor({
  productId,
  compact,
  onSaved,
}: {
  productId?: string;
  compact?: boolean;
  onSaved?: (id: string) => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(empty);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [attributes, setAttributes] = useState<AttributeRow[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [loading, setLoading] = useState(Boolean(productId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [variantForm, setVariantForm] = useState({ sku: '', price: '', attributeValueIds: [] as string[] });
  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>({});

  useEffect(() => {
    categoryClient.list({ page: 1, pageSize: 100 }).then((res) => setCategories(res.data.items)).catch(() => undefined);
    brandClient.list({ page: 1, pageSize: 100 }).then((res) => setBrands(res.data.items)).catch(() => undefined);
    attributeClient.list({ page: 1, pageSize: 100 }).then((res) => setAttributes(res.data.items)).catch(() => undefined);
    inventoryClient.warehouses({ page: 1, pageSize: 50 }).then((res) => setWarehouses(res.data.items)).catch(() => undefined);
    if (!productId) return;
    productClient
      .get(productId)
      .then((res) => applyProduct(res.data))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [productId]);

  function applyProduct(row: ProductDetail) {
    setProduct(row);
    const def = row.variants.find((v) => v.isDefault) ?? row.variants[0];
    setForm({
      ...empty,
      name: row.name,
      productCode: row.productCode,
      sku: row.sku ?? def?.sku ?? '',
      barcode: def?.barcode ?? '',
      shortDescription: row.shortDescription ?? '',
      description: row.description ?? '',
      categoryId: row.categoryId ?? '',
      brandId: row.brandId ?? '',
      productType: row.productType as 'SIMPLE' | 'VARIABLE',
      status: row.status,
      taxClass: row.taxClass ?? '',
      price: def?.price ?? '',
      salePrice: def?.salePrice ?? '',
      costPrice: def?.costPrice ?? '',
      weight: row.weight ?? '',
      length: row.length ?? '',
      width: row.width ?? '',
      height: row.height ?? '',
      seoTitle: row.seoTitle ?? '',
      seoDescription: row.seoDescription ?? '',
      isFeatured: Boolean(row.isFeatured),
      isNewArrival: Boolean(row.isNewArrival),
      isSpecialProduct: Boolean(row.isSpecialProduct),
      isHotSale: Boolean(row.isHotSale),
    });
    const next: Record<string, string> = {};
    for (const attr of row.attributes) {
      next[attr.attributeId] = attr.attributeValueId ?? attr.textValue ?? '';
    }
    setSelectedAttrs(next);
  }

  async function reloadMedia() {
    if (!product?.id && !productId) return;
    const id = product?.id ?? productId;
    if (!id) return;
    const res = await productClient.get(id);
    applyProduct(res.data);
  }

  function num(value: string) {
    return value === '' ? undefined : Number(value);
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const payload = {
        name: form.name,
        productCode: form.productCode || undefined,
        sku: form.sku || undefined,
        barcode: form.barcode || undefined,
        shortDescription: form.shortDescription || undefined,
        description: form.description || undefined,
        categoryId: form.categoryId || undefined,
        brandId: form.brandId || undefined,
        productType: form.productType,
        status: form.status,
        taxClass: form.taxClass || undefined,
        price: num(form.price),
        salePrice: num(form.salePrice),
        costPrice: num(form.costPrice),
        initialStock: num(form.initialStock),
        warehouseId: form.warehouseId || undefined,
        weight: num(form.weight),
        length: num(form.length),
        width: num(form.width),
        height: num(form.height),
        seoTitle: form.seoTitle || undefined,
        seoDescription: form.seoDescription || undefined,
        isFeatured: form.isFeatured,
        isNewArrival: form.isNewArrival,
        isSpecialProduct: form.isSpecialProduct,
        isHotSale: form.isHotSale,
        attributes: Object.entries(selectedAttrs)
          .filter(([, value]) => value)
          .map(([attributeId, value]) =>
            attributes.find((a) => a.id === attributeId)?.values.some((v) => v.id === value)
              ? { attributeId, attributeValueId: value }
              : { attributeId, textValue: value },
          ),
      };
      if (productId) {
        const res = await productClient.update(productId, payload);
        applyProduct(res.data);
      } else {
        const res = await productClient.create(payload);
        applyProduct(res.data);
        onSaved?.(res.data.id);
        if (!onSaved) router.replace(`/app/products/${res.data.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="dash-home">
        <LoadingState label="Loading product…" />
      </div>
    );
  }

  const variantAttrs = attributes.filter((a) => a.isVariant);
  const productAttrs = attributes.filter((a) => !a.isVariant);
  const currentId = product?.id ?? productId;

  const actions = (
    <div className="dash-editor-actions">
      {product ? <StatusBadge status={product.status} /> : null}
      {!compact ? (
        <Link className="btn" href="/app/products">
          Back
        </Link>
      ) : null}
      {currentId && product?.status !== 'ACTIVE' ? (
        <button className="btn" type="button" onClick={() => productClient.publish(currentId).then((r) => applyProduct(r.data))}>
          Publish
        </button>
      ) : null}
      {currentId && product?.status === 'ACTIVE' ? (
        <button className="btn" type="button" onClick={() => productClient.unpublish(currentId).then((r) => applyProduct(r.data))}>
          Unpublish
        </button>
      ) : null}
      <button className="dash-hero-cta" type="button" disabled={busy} onClick={() => void save()}>
        {busy ? 'Saving…' : 'Save'}
      </button>
    </div>
  );

  return (
    <div className={compact ? undefined : 'dash-home'}>
      {compact ? (
        <div className="toolbar" style={{ justifyContent: 'flex-end' }}>
          {actions}
        </div>
      ) : (
        <>
          <header className="dash-top">
            <h1>{productId ? 'Edit product' : 'New product'}</h1>
            <div />
            {actions}
          </header>
          <section className="dash-hero">
            <div className="dash-hero-art" aria-hidden>
              <span className="dash-blob dash-blob-a" />
              <span className="dash-blob dash-blob-b" />
              <Package size={72} strokeWidth={1.5} />
            </div>
            <div className="dash-hero-copy">
              <h2>{form.name || (productId ? 'Update catalog item' : 'Create a catalog item')}</h2>
              <p>Details, media, payment link, pricing, and inventory on one page.</p>
            </div>
          </section>
        </>
      )}
      {error ? <ErrorState message={error} /> : null}

      <div className="product-layout">
        <div className="product-main">
          <section className="card card-body">
            <h3 style={{ marginTop: 0 }}>Product details</h3>
            <div className="form-grid two">
              <div className="form-row">
                <label>Name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Product code</label>
                <input value={form.productCode} onChange={(e) => setForm({ ...form, productCode: e.target.value })} placeholder="Auto if empty" />
              </div>
              <div className="form-row" style={{ gridColumn: '1 / -1' }}>
                <label>Short description</label>
                <input value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} />
              </div>
              <div className="form-row" style={{ gridColumn: '1 / -1' }}>
                <label>Description</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={5} />
              </div>
            </div>
          </section>

          <ProductMediaPanel
            productId={currentId}
            media={product?.media ?? []}
            onChanged={() => void reloadMedia()}
            onError={setError}
          />

          <ProductPaymentLinks
            productId={currentId}
            defaultAmount={form.salePrice || form.price}
            onError={setError}
          />

          <section className="card card-body">
            <h3 style={{ marginTop: 0 }}>Pricing</h3>
            <div className="form-grid two">
              {form.productType === 'SIMPLE' ? (
                <>
                  <div className="form-row">
                    <label>SKU</label>
                    <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                  </div>
                  <div className="form-row">
                    <label>Barcode</label>
                    <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
                  </div>
                  <div className="form-row">
                    <label>Price</label>
                    <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                  </div>
                  <div className="form-row">
                    <label>Sale price</label>
                    <input value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} />
                  </div>
                  <div className="form-row">
                    <label>Cost price</label>
                    <input value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} />
                  </div>
                </>
              ) : (
                <p style={{ gridColumn: '1 / -1' }}>Set prices on each variant.</p>
              )}
              <div className="form-row">
                <label>Tax class</label>
                <input value={form.taxClass} onChange={(e) => setForm({ ...form, taxClass: e.target.value })} />
              </div>
            </div>
          </section>

          <section className="card card-body">
            <h3 style={{ marginTop: 0 }}>Inventory</h3>
            <div className="form-grid two">
              {!productId && form.productType === 'SIMPLE' ? (
                <>
                  <div className="form-row">
                    <label>Opening stock</label>
                    <input value={form.initialStock} onChange={(e) => setForm({ ...form, initialStock: e.target.value })} />
                  </div>
                  <div className="form-row">
                    <label>Warehouse</label>
                    <select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                      <option value="">Default warehouse</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <p style={{ gridColumn: '1 / -1', color: 'var(--text-muted)' }}>
                  Adjust stock from Inventory. Opening stock is recorded as a purchase movement when the product is created.
                </p>
              )}
              {product?.variants.map((v) => (
                <div key={v.id} className="card card-body">
                  <strong>{v.sku}</strong>
                  <p style={{ margin: '6px 0 0' }}>On hand: {v.stock}</p>
                </div>
              ))}
            </div>
          </section>

          {form.productType === 'VARIABLE' ? (
            <section className="card card-body">
              <h3 style={{ marginTop: 0 }}>Variants</h3>
              {product?.variants.map((v) => (
                <div key={v.id} className="card card-body" style={{ marginBottom: 8 }}>
                  <strong>{v.sku}</strong> · ₹{v.price} · stock {v.stock}
                  <div>{v.attributes.map((a) => `${a.attribute.name}: ${a.attributeValue.value}`).join(' · ')}</div>
                </div>
              ))}
              {currentId ? (
                <div className="form-grid two" style={{ marginTop: 16 }}>
                  <div className="form-row">
                    <label>Variant SKU</label>
                    <input value={variantForm.sku} onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })} />
                  </div>
                  <div className="form-row">
                    <label>Price</label>
                    <input value={variantForm.price} onChange={(e) => setVariantForm({ ...variantForm, price: e.target.value })} />
                  </div>
                  {variantAttrs.map((attr) => (
                    <div className="form-row" key={attr.id}>
                      <label>{attr.name}</label>
                      <select
                        onChange={(e) => {
                          const rest = variantForm.attributeValueIds.filter((id) => !attr.values.some((v) => v.id === id));
                          setVariantForm({
                            ...variantForm,
                            attributeValueIds: e.target.value ? [...rest, e.target.value] : rest,
                          });
                        }}
                      >
                        <option value="">Select</option>
                        {attr.values.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.value}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  <button
                    className="btn btn-primary"
                    type="button"
                    onClick={() =>
                      productClient
                        .saveVariant(currentId, {
                          sku: variantForm.sku,
                          price: Number(variantForm.price || 0),
                          attributeValueIds: variantForm.attributeValueIds,
                        })
                        .then((res) => applyProduct(res.data))
                        .catch((err: Error) => setError(err.message))
                    }
                  >
                    Add variant
                  </button>
                </div>
              ) : (
                <p>Save the product first, then add variants.</p>
              )}
            </section>
          ) : null}

          {productAttrs.length ? (
            <section className="card card-body">
              <h3 style={{ marginTop: 0 }}>Attributes</h3>
              <div className="form-grid two">
                {productAttrs.map((attr) => (
                  <div className="form-row" key={attr.id}>
                    <label>{attr.name}</label>
                    {attr.values.length ? (
                      <select
                        value={selectedAttrs[attr.id] ?? ''}
                        onChange={(e) => setSelectedAttrs({ ...selectedAttrs, [attr.id]: e.target.value })}
                      >
                        <option value="">None</option>
                        {attr.values.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.value}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={selectedAttrs[attr.id] ?? ''}
                        onChange={(e) => setSelectedAttrs({ ...selectedAttrs, [attr.id]: e.target.value })}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="card card-body">
            <h3 style={{ marginTop: 0 }}>Shipping & SEO</h3>
            <div className="form-grid two">
              <div className="form-row">
                <label>Weight</label>
                <input value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Length</label>
                <input value={form.length} onChange={(e) => setForm({ ...form, length: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Width</label>
                <input value={form.width} onChange={(e) => setForm({ ...form, width: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Height</label>
                <input value={form.height} onChange={(e) => setForm({ ...form, height: e.target.value })} />
              </div>
              <div className="form-row" style={{ gridColumn: '1 / -1' }}>
                <label>SEO title</label>
                <input value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} />
              </div>
              <div className="form-row" style={{ gridColumn: '1 / -1' }}>
                <label>SEO description</label>
                <textarea value={form.seoDescription} onChange={(e) => setForm({ ...form, seoDescription: e.target.value })} rows={3} />
              </div>
            </div>
          </section>
        </div>

        <aside className="product-side">
          <section className="card card-body">
            <h3 style={{ marginTop: 0 }}>Status</h3>
            <div className="form-grid">
              <div className="form-row">
                <label>Type</label>
                <select
                  value={form.productType}
                  disabled={Boolean(productId)}
                  onChange={(e) => setForm({ ...form, productType: e.target.value as 'SIMPLE' | 'VARIABLE' })}
                >
                  <option value="SIMPLE">Simple</option>
                  <option value="VARIABLE">Variable</option>
                </select>
              </div>
              <div className="form-row">
                <label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
            </div>
          </section>
          <section className="card card-body">
            <h3 style={{ marginTop: 0 }}>Organization</h3>
            <div className="form-grid">
              <div className="form-row">
                <label>Category</label>
                <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">None</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label>Brand</label>
                <select value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })}>
                  <option value="">None</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>
          <section className="card card-body">
            <h3 style={{ marginTop: 0 }}>Highlights</h3>
            <div className="form-grid">
              <label className="check-row">
                <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                Featured
              </label>
              <label className="check-row">
                <input type="checkbox" checked={form.isNewArrival} onChange={(e) => setForm({ ...form, isNewArrival: e.target.checked })} />
                New arrival
              </label>
              <label className="check-row">
                <input type="checkbox" checked={form.isSpecialProduct} onChange={(e) => setForm({ ...form, isSpecialProduct: e.target.checked })} />
                Special product
              </label>
              <label className="check-row">
                <input type="checkbox" checked={form.isHotSale} onChange={(e) => setForm({ ...form, isHotSale: e.target.checked })} />
                Hot sale
              </label>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
