'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Copy,
  Download,
  Eye,
  FileText,
  Leaf,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import {
  inventoryClient,
  mediaUrl,
  productClient,
  type ProductRow,
} from '@/lib/api/catalog';
import {
  EmptyState,
  ErrorState,
  IconTip,
  LoadingState,
  PermissionGate,
  StatusBadge,
} from '@/components/ui/primitives';
import { ConfirmModal, ViewDrawer } from '@/components/ui/overlays';
import { Pagination } from '@/components/ui/filters';

export default function ProductsPage() {
  const { can, session } = useAuth();
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ProductRow | null>(null);
  const [deleting, setDeleting] = useState<ProductRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState({ all: 0, active: 0, draft: 0, lowStock: 0 });

  const initials = `${session?.user.firstName?.[0] ?? 'P'}${session?.user.lastName?.[0] ?? ''}`.toUpperCase();

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await productClient.list({
        page,
        pageSize: 20,
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data.items);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products');
    } finally {
      setLoading(false);
    }
  }

  async function loadStats() {
    try {
      const [all, active, draft, inv] = await Promise.all([
        productClient.list({ page: 1, pageSize: 1 }),
        productClient.list({ page: 1, pageSize: 1, status: 'ACTIVE' }),
        productClient.list({ page: 1, pageSize: 1, status: 'DRAFT' }),
        can('inventory.view')
          ? inventoryClient.summary().catch(() => null)
          : Promise.resolve(null),
      ]);
      setStats({
        all: all.data.meta.total,
        active: active.data.meta.total,
        draft: draft.data.meta.total,
        lowStock: inv?.data.lowStock ?? 0,
      });
    } catch {
      /* keep previous stats */
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  useEffect(() => {
    void loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onExport() {
    try {
      const res = await productClient.export();
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'products.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    }
  }

  return (
    <div className="dash-home">
      <header className="dash-top">
        <h1>Products</h1>
        <label className="dash-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setPage(1);
                void load();
              }
            }}
            placeholder="Search name, SKU, product code"
          />
        </label>
        <div className="dash-top-actions">
          <PermissionGate permission="products.export" can={can}>
            <button className="dash-icon-btn" type="button" onClick={() => void onExport()} aria-label="Export">
              <Download size={18} />
            </button>
          </PermissionGate>
          <span className="dash-avatar" title={session?.user.email}>
            {initials}
          </span>
        </div>
      </header>

      <section className="dash-hero">
        <div className="dash-hero-art" aria-hidden>
          <span className="dash-blob dash-blob-a" />
          <span className="dash-blob dash-blob-b" />
          <ShoppingBag size={72} strokeWidth={1.5} />
        </div>
        <div className="dash-hero-copy">
          <h2>Catalog for this business</h2>
          <p>Add products, publish them, and keep stock visible from one place.</p>
          <PermissionGate permission="products.create" can={can}>
            <Link className="dash-hero-cta" href="/app/products/new">
              <Plus size={16} /> Add product
            </Link>
          </PermissionGate>
        </div>
        <Leaf className="dash-hero-leaf" size={36} aria-hidden />
      </section>

      <div className="dash-metrics">
        <article className="dash-metric dash-metric--mint">
          <span className="dash-metric-icon">
            <Package size={20} />
          </span>
          <h3>All products</h3>
          <strong>{stats.all.toLocaleString('en-IN')}</strong>
          <span className="dash-metric-hint">In this catalog</span>
        </article>
        <article className="dash-metric dash-metric--peach">
          <span className="dash-metric-icon">
            <ShoppingBag size={20} />
          </span>
          <h3>Active</h3>
          <strong>{stats.active.toLocaleString('en-IN')}</strong>
          <span className="dash-metric-hint">Live on the store</span>
        </article>
        <article className="dash-metric dash-metric--butter">
          <span className="dash-metric-icon">
            <FileText size={20} />
          </span>
          <h3>Drafts</h3>
          <strong>{stats.draft.toLocaleString('en-IN')}</strong>
          <span className="dash-metric-hint">Not published yet</span>
        </article>
        <article className="dash-metric dash-metric--sky">
          <span className="dash-metric-icon">
            <TriangleAlert size={20} />
          </span>
          <h3>Low stock</h3>
          <strong>{stats.lowStock.toLocaleString('en-IN')}</strong>
          <span className="dash-metric-hint">Below threshold</span>
        </article>
      </div>

      <section className="dash-panel" style={{ marginBottom: 16 }}>
        <div className="dash-panel-head">
          <h3>Catalog</h3>
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            aria-label="Status filter"
          >
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
        {loading ? <LoadingState /> : null}
        {error ? <ErrorState message={error} /> : null}
        {!loading && !error && rows.length === 0 ? (
          <EmptyState title="No products found" hint="Create a product or adjust filters." />
        ) : null}
        {!loading && rows.length > 0 ? (
          <>
            <div className="prod-grid">
              {rows.map((row) => (
                <article className="prod-card" key={row.id}>
                  <div className="prod-card-media">
                    {row.imageUrl ? (
                      <img src={mediaUrl(row.imageUrl)} alt="" />
                    ) : (
                      <span className="prod-card-placeholder">
                        <Package size={32} />
                      </span>
                    )}
                    <StatusBadge status={row.status} />
                  </div>
                  <div className="prod-card-body">
                    <strong>{row.name}</strong>
                    <p>
                      {row.category?.name ?? 'Uncategorized'}
                      {row.brand ? ` · ${row.brand.name}` : ''}
                    </p>
                    <div className="prod-card-meta">
                      <span>₹{row.price ?? '0.00'}</span>
                      <span>Stock {row.stock ?? 0}</span>
                    </div>
                    <div className="prod-card-sku">
                      {row.productCode}
                      {row.sku ? ` · ${row.sku}` : ''}
                    </div>
                    <div className="row-actions">
                      <IconTip label="View">
                        <button className="dash-icon-btn prod-mini" type="button" onClick={() => setViewing(row)}>
                          <Eye size={16} />
                        </button>
                      </IconTip>
                      <PermissionGate permission="products.update" can={can}>
                        <IconTip label="Edit">
                          <Link className="dash-icon-btn prod-mini" href={`/app/products/${row.id}`}>
                            <Pencil size={16} />
                          </Link>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="products.duplicate" can={can}>
                        <IconTip label="Duplicate">
                          <button
                            className="dash-icon-btn prod-mini"
                            type="button"
                            onClick={() =>
                              productClient
                                .duplicate(row.id)
                                .then(() => {
                                  void load();
                                  void loadStats();
                                })
                                .catch((err: Error) => setError(err.message))
                            }
                          >
                            <Copy size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                      <PermissionGate permission="products.delete" can={can}>
                        <IconTip label="Delete">
                          <button className="dash-icon-btn prod-mini" type="button" onClick={() => setDeleting(row)}>
                            <Trash2 size={16} />
                          </button>
                        </IconTip>
                      </PermissionGate>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <Pagination page={page} total={total} onPageChange={setPage} label={`${total} products`} />
          </>
        ) : null}
      </section>

      {viewing ? (
        <ViewDrawer title="Product" onClose={() => setViewing(null)}>
          <p>
            <strong>{viewing.name}</strong>
          </p>
          <p>
            {viewing.productCode} · {viewing.sku ?? 'no SKU'}
          </p>
          <p>
            <StatusBadge status={viewing.status} />
          </p>
          <p>Stock: {viewing.stock ?? 0}</p>
          <PermissionGate permission="products.update" can={can}>
            <Link className="dash-hero-cta" href={`/app/products/${viewing.id}`}>
              Edit product
            </Link>
          </PermissionGate>
        </ViewDrawer>
      ) : null}

      {deleting ? (
        <ConfirmModal
          title="Delete product"
          message={`Archive and hide ${deleting.name}? Stock history is kept.`}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setBusy(true);
            productClient
              .remove(deleting.id)
              .then(() => {
                setDeleting(null);
                void load();
                void loadStats();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        />
      ) : null}
    </div>
  );
}
