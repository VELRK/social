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
  slug: string;
  offeringType: string;
  basePrice: number;
  currency: string;
  status: string;
}

interface Category {
  id: string;
  name: string;
}

export default function ProductsPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    basePrice: "",
    offeringType: "PRODUCT",
    categoryId: "",
    status: "draft",
  });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (statusFilter) params.set("status", statusFilter);
    const result = await apiFetch<Product[]>(`/products?${params}`);
    if (result.success && result.data) setItems(result.data);
  }, [search, statusFilter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    apiFetch<Category[]>("/categories").then((result) => {
      if (result.success && result.data) setCategories(result.data);
    });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const result = await apiFetch("/products", {
      method: "POST",
      body: JSON.stringify({
        name: form.name,
        basePrice: Number(form.basePrice) || 0,
        offeringType: form.offeringType,
        categoryId: form.categoryId || undefined,
        status: form.status,
      }),
    });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to create product");
      return;
    }
    setShowForm(false);
    setForm({ name: "", basePrice: "", offeringType: "PRODUCT", categoryId: "", status: "draft" });
    load();
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/commerce/products" title="Products" subtitle="Catalog, variants, and pricing">
        <button className={shared.primaryBtn} onClick={() => setShowForm(true)}>
          Add product
        </button>
      </ModuleHeader>

      <div className={styles.toolbar}>
        <input
          className={styles.searchInput}
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {items.length === 0 ? (
        <div className={styles.empty}>No products yet.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Price</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.offeringType}</td>
                <td>{p.currency} {p.basePrice.toFixed(2)}</td>
                <td>
                  <span className={`${styles.badge} ${p.status === "active" ? styles.badgeActive : ""}`}>
                    {p.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <div className={styles.modal} onClick={() => setShowForm(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>New product</h2>
            {error && <div className={shared.error}>{error}</div>}
            <form onSubmit={handleCreate}>
              <div className={shared.formGroup}>
                <label>Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className={shared.row}>
                <div className={shared.formGroup}>
                  <label>Base price</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.basePrice}
                    onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                  />
                </div>
                <div className={shared.formGroup}>
                  <label>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                  </select>
                </div>
              </div>
              <div className={shared.row}>
                <div className={shared.formGroup}>
                  <label>Offering type</label>
                  <select
                    value={form.offeringType}
                    onChange={(e) => setForm({ ...form, offeringType: e.target.value })}
                  >
                    <option value="PRODUCT">Product</option>
                    <option value="SERVICE">Service</option>
                    <option value="MEMBERSHIP">Membership</option>
                    <option value="BOOKING">Booking</option>
                    <option value="COURSE">Course</option>
                    <option value="PACKAGE">Package</option>
                  </select>
                </div>
                <div className={shared.formGroup}>
                  <label>Category</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  >
                    <option value="">None</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button type="submit" className={shared.submitBtn}>Create</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
