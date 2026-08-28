"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Product {
  id: string;
  name: string;
}

interface Variant {
  id: string;
  name: string;
  sku: string | null;
  price: number;
  status: string;
}

interface Inventory {
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  trackInventory: boolean;
}

interface VariantRow extends Variant {
  inventory: Inventory | null;
}

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState("");
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    apiFetch<Product[]>("/products?status=active&limit=100").then((result) => {
      if (result.success && result.data) setProducts(result.data);
    });
  }, []);

  const loadVariants = useCallback(async () => {
    if (!productId) {
      setVariants([]);
      return;
    }
    const result = await apiFetch<Variant[]>(`/products/${productId}/variants`);
    if (!result.success || !result.data) return;

    const rows = await Promise.all(
      result.data.map(async (variant) => {
        const invResult = await apiFetch<Inventory>(`/variants/${variant.id}/inventory`);
        return {
          ...variant,
          inventory: invResult.success ? invResult.data ?? null : null,
        };
      })
    );
    setVariants(rows);
  }, [productId]);

  useEffect(() => { loadVariants(); }, [loadVariants]);

  async function handleUpdate(variantId: string) {
    setError("");
    setMessage("");
    const quantity = Number(editQty);
    if (!Number.isInteger(quantity) || quantity < 0) {
      setError("Enter a valid quantity");
      return;
    }
    const result = await apiFetch(`/variants/${variantId}/inventory`, {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to update inventory");
      return;
    }
    setEditingId(null);
    setMessage("Inventory updated");
    loadVariants();
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/commerce/inventory" title="Inventory" subtitle="Stock levels and low-stock alerts" />

      <div className={styles.toolbar}>
        <select
          className={styles.filterSelect}
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          style={{ flex: 1 }}
        >
          <option value="">Select a product</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {error && <div className={shared.error}>{error}</div>}
      {message && (
        <div style={{ color: "var(--success)", fontSize: "0.875rem", marginBottom: "1rem" }}>
          {message}
        </div>
      )}

      {!productId ? (
        <div className={styles.empty}>Select a product to view variant inventory.</div>
      ) : variants.length === 0 ? (
        <div className={styles.empty}>No variants for this product.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Variant</th>
              <th>SKU</th>
              <th>On hand</th>
              <th>Reserved</th>
              <th>Available</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {variants.map((v) => (
              <tr key={v.id}>
                <td>{v.name}</td>
                <td>{v.sku ?? "—"}</td>
                <td>{v.inventory?.quantity ?? "—"}</td>
                <td>{v.inventory?.reservedQuantity ?? "—"}</td>
                <td>{v.inventory?.availableQuantity ?? "—"}</td>
                <td>
                  {editingId === v.id ? (
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <input
                        type="number"
                        min="0"
                        value={editQty}
                        onChange={(e) => setEditQty(e.target.value)}
                        style={{ width: "80px", padding: "0.25rem" }}
                      />
                      <button className={shared.primaryBtn} onClick={() => handleUpdate(v.id)}>
                        Save
                      </button>
                      <button className={shared.secondaryBtn} onClick={() => setEditingId(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className={shared.secondaryBtn}
                      onClick={() => {
                        setEditingId(v.id);
                        setEditQty(String(v.inventory?.quantity ?? 0));
                      }}
                    >
                      Edit
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </DashboardLayout>
  );
}
