'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import {
  inventoryClient,
  type InventorySummary,
  type MovementRow,
  type StockRow,
  type WarehouseRow,
} from '@/lib/api/catalog';
import {
  EmptyState,
  ErrorState,
  IconTip,
  LoadingState,
  PageHeader,
  PermissionGate,
  StatusBadge,
} from '@/components/ui/primitives';
import { ConfirmModal, FormModal } from '@/components/ui/overlays';
import { FilterBar, Pagination, SearchBar } from '@/components/ui/filters';

type Tab = 'stock' | 'warehouses' | 'movements';

const MOVEMENT_TYPES = [
  { value: '', label: 'All types' },
  { value: 'SALE', label: 'Sale' },
  { value: 'PURCHASE', label: 'Purchase' },
  { value: 'RETURN', label: 'Return' },
  { value: 'CANCELLED_ORDER', label: 'Cancelled order' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
  { value: 'DAMAGE', label: 'Damage' },
  { value: 'TRANSFER_IN', label: 'Transfer in' },
  { value: 'TRANSFER_OUT', label: 'Transfer out' },
];

export default function InventoryPage() {
  const { can } = useAuth();
  const [tab, setTab] = useState<Tab>('stock');
  const [stock, setStock] = useState<StockRow[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [stockTotal, setStockTotal] = useState(0);
  const [whTotal, setWhTotal] = useState(0);
  const [mvTotal, setMvTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [warehouseId, setWarehouseId] = useState('');
  const [movementType, setMovementType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState<StockRow | null>(null);
  const [transferring, setTransferring] = useState<StockRow | null>(null);
  const [creatingWh, setCreatingWh] = useState(false);
  const [editingWh, setEditingWh] = useState<WarehouseRow | null>(null);
  const [deletingWh, setDeletingWh] = useState<WarehouseRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [qty, setQty] = useState('0');
  const [note, setNote] = useState('');
  const [adjustType, setAdjustType] = useState('PURCHASE');
  const [toWarehouseId, setToWarehouseId] = useState('');
  const [whForm, setWhForm] = useState({ code: '', name: '', address: '', isDefault: false, isActive: true });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [s, w, m, sum] = await Promise.all([
        inventoryClient.stock({
          page,
          pageSize: 20,
          search: search || undefined,
          lowStock: lowOnly || undefined,
          warehouseId: warehouseId || undefined,
        }),
        inventoryClient.warehouses({ page: tab === 'warehouses' ? page : 1, pageSize: 50 }),
        inventoryClient.movements({
          page: tab === 'movements' ? page : 1,
          pageSize: 20,
          search: tab === 'movements' ? search || undefined : undefined,
          type: movementType || undefined,
          warehouseId: warehouseId || undefined,
        }),
        inventoryClient.summary(),
      ]);
      setStock(s.data.items);
      setStockTotal(s.data.meta.total);
      setWarehouses(w.data.items);
      setWhTotal(w.data.meta.total);
      setMovements(m.data.items);
      setMvTotal(m.data.meta.total);
      setSummary(sum.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inventory');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, lowOnly, warehouseId, movementType, tab]);

  const pageTotal = tab === 'stock' ? stockTotal : tab === 'warehouses' ? whTotal : mvTotal;

  return (
    <div>
      <PageHeader
        title="Inventory"
        description="On-hand, reserved for open orders, sales movements, warehouses, and transfers"
        actions={
          <PermissionGate permission="inventory.create" can={can}>
            <button className="btn btn-primary" type="button" onClick={() => setCreatingWh(true)}>
              <Plus size={16} /> Add warehouse
            </button>
          </PermissionGate>
        }
      />

      {summary ? (
        <div className="grid-cards" style={{ marginBottom: 16 }}>
          <div className="card card-body">
            <div className="muted">On hand</div>
            <strong>{summary.onHand}</strong>
          </div>
          <div className="card card-body">
            <div className="muted">Reserved (open orders)</div>
            <strong>{summary.reserved}</strong>
          </div>
          <div className="card card-body">
            <div className="muted">Available to sell</div>
            <strong>{summary.available}</strong>
          </div>
          <div className="card card-body">
            <div className="muted">Low stock locations</div>
            <strong>{summary.lowStock}</strong>
          </div>
        </div>
      ) : null}

      <div className="tabs">
        <button className={`tab ${tab === 'stock' ? 'active' : ''}`} type="button" onClick={() => { setTab('stock'); setPage(1); }}>
          Stock
        </button>
        <button
          className={`tab ${tab === 'warehouses' ? 'active' : ''}`}
          type="button"
          onClick={() => {
            setTab('warehouses');
            setPage(1);
          }}
        >
          Warehouses
        </button>
        <button
          className={`tab ${tab === 'movements' ? 'active' : ''}`}
          type="button"
          onClick={() => {
            setTab('movements');
            setPage(1);
          }}
        >
          Movements
        </button>
      </div>
      <FilterBar>
        <SearchBar
          value={search}
          onChange={setSearch}
          onSubmit={() => {
            setPage(1);
            void load();
          }}
          placeholder={tab === 'movements' ? 'Search note or order id' : 'Search SKU or product'}
        />
        <select
          value={warehouseId}
          onChange={(e) => {
            setWarehouseId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All warehouses</option>
          {warehouses.map((wh) => (
            <option key={wh.id} value={wh.id}>
              {wh.name}
            </option>
          ))}
        </select>
        {tab === 'stock' ? (
          <label className="check-row">
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => {
                setLowOnly(e.target.checked);
                setPage(1);
              }}
            />
            Low available stock
          </label>
        ) : null}
        {tab === 'movements' ? (
          <select
            value={movementType}
            onChange={(e) => {
              setMovementType(e.target.value);
              setPage(1);
            }}
          >
            {MOVEMENT_TYPES.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : null}
        <button className="btn" type="button" onClick={() => void load()}>
          Search
        </button>
      </FilterBar>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}

      {tab === 'stock' && !loading ? (
        stock.length === 0 ? (
          <EmptyState title="No stock records" hint="Create a product with opening stock, or receive a purchase." />
        ) : (
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Warehouse</th>
                  <th>On hand</th>
                  <th>Reserved</th>
                  <th>Available</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {stock.map((row) => (
                  <tr key={row.id}>
                    <td>
                      {row.variant.product.name}
                      {row.isLow ? (
                        <div>
                          <StatusBadge status="LOW" />
                        </div>
                      ) : null}
                    </td>
                    <td>{row.variant.sku}</td>
                    <td>{row.warehouse.name}</td>
                    <td>{row.quantity}</td>
                    <td>{row.reserved}</td>
                    <td>{row.available}</td>
                    <td>
                      <div className="row-actions">
                        <PermissionGate permission="inventory.adjust" can={can}>
                          <IconTip label="Receive or adjust">
                            <button
                              className="btn btn-icon"
                              type="button"
                              onClick={() => {
                                setQty('1');
                                setNote('');
                                setAdjustType('PURCHASE');
                                setAdjusting(row);
                              }}
                            >
                              <Plus size={16} />
                            </button>
                          </IconTip>
                        </PermissionGate>
                        <PermissionGate permission="inventory.update" can={can}>
                          <IconTip label="Transfer">
                            <button
                              className="btn btn-icon"
                              type="button"
                              onClick={() => {
                                setQty('1');
                                setNote('');
                                setToWarehouseId(warehouses.find((w) => w.id !== row.warehouse.id)?.id ?? '');
                                setTransferring(row);
                              }}
                            >
                              <ArrowLeftRight size={16} />
                            </button>
                          </IconTip>
                        </PermissionGate>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {tab === 'warehouses' && !loading ? (
        warehouses.length === 0 ? (
          <EmptyState title="No warehouses" />
        ) : (
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Default</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {warehouses.map((row) => (
                  <tr key={row.id}>
                    <td>{row.code}</td>
                    <td>{row.name}</td>
                    <td>{row.isDefault ? 'Yes' : 'No'}</td>
                    <td>
                      <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td>
                      <div className="row-actions">
                        <PermissionGate permission="inventory.update" can={can}>
                          <IconTip label="Edit">
                            <button
                              className="btn btn-icon"
                              type="button"
                              onClick={() => {
                                setWhForm({
                                  code: row.code,
                                  name: row.name,
                                  address: row.address ?? '',
                                  isDefault: row.isDefault,
                                  isActive: row.isActive,
                                });
                                setEditingWh(row);
                              }}
                            >
                              <Pencil size={16} />
                            </button>
                          </IconTip>
                        </PermissionGate>
                        <PermissionGate permission="inventory.delete" can={can}>
                          <IconTip label="Delete">
                            <button className="btn btn-icon" type="button" onClick={() => setDeletingWh(row)}>
                              <Trash2 size={16} />
                            </button>
                          </IconTip>
                        </PermissionGate>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {tab === 'movements' && !loading ? (
        movements.length === 0 ? (
          <EmptyState title="No movements yet" hint="Sales write a SALE movement when an order is confirmed." />
        ) : (
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Type</th>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Qty</th>
                  <th>Before → After</th>
                  <th>Warehouse</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.createdAt).toLocaleString()}</td>
                    <td>
                      <StatusBadge status={row.type} />
                    </td>
                    <td>{row.variant.product.name}</td>
                    <td>{row.variant.sku}</td>
                    <td>{row.quantity}</td>
                    <td>
                      {row.quantityBefore} → {row.quantityAfter}
                    </td>
                    <td>{row.warehouse.name}</td>
                    <td>
                      {row.referenceType === 'ORDER' && row.referenceId ? (
                        <Link href={`/app/orders/${row.referenceId}`}>{row.note || 'Order'}</Link>
                      ) : (
                        row.note || row.referenceType || '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {!loading ? <Pagination page={page} pageSize={20} total={pageTotal} onPageChange={setPage} /> : null}

      {adjusting ? (
        <FormModal
          title={`${adjusting.variant.sku} — receive / adjust`}
          onCancel={() => setAdjusting(null)}
          onSubmit={() => {
            setBusy(true);
            inventoryClient
              .adjust({
                warehouseId: adjusting.warehouse.id,
                variantId: adjusting.variant.id,
                quantity: Number(qty),
                type: adjustType,
                note: note || undefined,
              })
              .then(() => {
                setAdjusting(null);
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
          busy={busy}
          submitLabel="Save movement"
        >
          <p className="muted">
            Sales reduce stock automatically when an order is confirmed. Use this only for purchases, counts, or damage.
            Positive quantity increases on-hand.
          </p>
          <div className="form-grid">
            <div className="form-row">
              <label>Type</label>
              <select value={adjustType} onChange={(e) => setAdjustType(e.target.value)}>
                <option value="PURCHASE">Purchase / receive</option>
                <option value="ADJUSTMENT">Adjustment / count</option>
                <option value="DAMAGE">Damage</option>
              </select>
            </div>
            <div className="form-row">
              <label>Quantity delta</label>
              <input value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
            <div className="form-row">
              <label>Note</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
        </FormModal>
      ) : null}

      {transferring ? (
        <FormModal
          title={`Transfer ${transferring.variant.sku}`}
          onCancel={() => setTransferring(null)}
          busy={busy}
          submitLabel="Transfer"
          onSubmit={() => {
            setBusy(true);
            inventoryClient
              .transfer({
                fromWarehouseId: transferring.warehouse.id,
                toWarehouseId,
                variantId: transferring.variant.id,
                quantity: Number(qty),
                note: note || undefined,
              })
              .then(() => {
                setTransferring(null);
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <div className="form-grid">
            <div className="form-row">
              <label>From</label>
              <input value={transferring.warehouse.name} disabled />
            </div>
            <div className="form-row">
              <label>To warehouse</label>
              <select value={toWarehouseId} onChange={(e) => setToWarehouseId(e.target.value)}>
                <option value="">Select</option>
                {warehouses
                  .filter((w) => w.id !== transferring.warehouse.id && w.isActive)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="form-row">
              <label>Quantity</label>
              <input value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
            <div className="form-row">
              <label>Note</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
        </FormModal>
      ) : null}

      {creatingWh ? (
        <FormModal
          title="Add warehouse"
          onCancel={() => setCreatingWh(false)}
          busy={busy}
          onSubmit={() => {
            setBusy(true);
            inventoryClient
              .createWarehouse({ code: whForm.code, name: whForm.name, address: whForm.address || undefined })
              .then(() => {
                setCreatingWh(false);
                setWhForm({ code: '', name: '', address: '', isDefault: false, isActive: true });
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <div className="form-grid">
            <div className="form-row">
              <label>Code</label>
              <input value={whForm.code} onChange={(e) => setWhForm({ ...whForm, code: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Name</label>
              <input value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Address</label>
              <input value={whForm.address} onChange={(e) => setWhForm({ ...whForm, address: e.target.value })} />
            </div>
          </div>
        </FormModal>
      ) : null}

      {editingWh ? (
        <FormModal
          title={`Edit ${editingWh.code}`}
          onCancel={() => setEditingWh(null)}
          busy={busy}
          submitLabel="Save"
          onSubmit={() => {
            setBusy(true);
            inventoryClient
              .updateWarehouse(editingWh.id, {
                name: whForm.name,
                address: whForm.address || null,
                isDefault: whForm.isDefault,
                isActive: whForm.isActive,
              })
              .then(() => {
                setEditingWh(null);
                return load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <div className="form-grid">
            <div className="form-row">
              <label>Name</label>
              <input value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Address</label>
              <input value={whForm.address} onChange={(e) => setWhForm({ ...whForm, address: e.target.value })} />
            </div>
            <label className="check-row">
              <input
                type="checkbox"
                checked={whForm.isDefault}
                onChange={(e) => setWhForm({ ...whForm, isDefault: e.target.checked })}
              />
              Default warehouse
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={whForm.isActive}
                onChange={(e) => setWhForm({ ...whForm, isActive: e.target.checked })}
              />
              Active
            </label>
          </div>
        </FormModal>
      ) : null}

      {deletingWh ? (
        <ConfirmModal
          title="Delete warehouse"
          message={`Remove ${deletingWh.name}? It must have zero on-hand stock.`}
          busy={busy}
          onCancel={() => setDeletingWh(null)}
          onConfirm={() => {
            setBusy(true);
            inventoryClient
              .removeWarehouse(deletingWh.id)
              .then(() => {
                setDeletingWh(null);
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
