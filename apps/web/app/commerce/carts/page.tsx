"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Cart {
  id: string;
  customerId: string | null;
  status: string;
  currency: string;
  createdAt: string;
}

interface CartItem {
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface CartCalculation {
  itemCount: number;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  items: CartItem[];
}

export default function CartsPage() {
  const [items, setItems] = useState<Cart[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<CartCalculation | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    const result = await apiFetch<Cart[]>(`/carts?${params}`);
    if (result.success && result.data) setItems(result.data);
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function viewCart(cartId: string) {
    const result = await apiFetch<CartCalculation>(`/carts/${cartId}/calculate`);
    if (result.success && result.data) {
      setSelected(result.data);
      setSelectedId(cartId);
    }
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/commerce/carts" title="Carts" subtitle="Active shopping baskets" />

      <div className={styles.toolbar}>
        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="converted">Converted</option>
          <option value="abandoned">Abandoned</option>
        </select>
      </div>

      {items.length === 0 ? (
        <div className={styles.empty}>No carts found.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Cart ID</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Currency</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id}>
                <td style={{ fontFamily: "monospace", fontSize: "0.75rem" }}>{c.id.slice(0, 8)}…</td>
                <td>{c.customerId ? c.customerId.slice(0, 8) + "…" : "—"}</td>
                <td>
                  <span className={`${styles.badge} ${c.status === "active" ? styles.badgeActive : ""}`}>
                    {c.status}
                  </span>
                </td>
                <td>{c.currency}</td>
                <td>{new Date(c.createdAt).toLocaleDateString()}</td>
                <td>
                  <button className={shared.secondaryBtn} onClick={() => viewCart(c.id)}>
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {selected && (
        <div className={styles.modal} onClick={() => setSelected(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>Cart {selectedId?.slice(0, 8)}…</h2>
            {selected.items.length === 0 ? (
              <p style={{ color: "var(--muted)" }}>No items in cart.</p>
            ) : (
              <table className={styles.table} style={{ marginTop: "1rem" }}>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Variant</th>
                    <th>Qty</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.items.map((item, i) => (
                    <tr key={i}>
                      <td>{item.productName}</td>
                      <td>{item.variantName}</td>
                      <td>{item.quantity}</td>
                      <td>{item.lineTotal.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div style={{ marginTop: "1rem", fontSize: "0.875rem" }}>
              <p>Subtotal: {selected.subtotal.toFixed(2)}</p>
              <p>Tax: {selected.tax.toFixed(2)}</p>
              <p><strong>Total: {selected.total.toFixed(2)}</strong></p>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
