"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
}

export default function CategoriesPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const result = await apiFetch<Category[]>("/categories");
    if (result.success && result.data) setItems(result.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const result = await apiFetch("/categories", {
      method: "POST",
      body: JSON.stringify({
        name: form.name,
        description: form.description || undefined,
      }),
    });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to create category");
      return;
    }
    setShowForm(false);
    setForm({ name: "", description: "" });
    load();
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/commerce/categories" title="Categories" subtitle="Organize your product catalog">
        <button className={shared.primaryBtn} onClick={() => setShowForm(true)}>
          Add category
        </button>
      </ModuleHeader>

      {items.length === 0 ? (
        <div className={styles.empty}>No categories yet.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Slug</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{c.slug}</td>
                <td>{c.description ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <div className={styles.modal} onClick={() => setShowForm(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>New category</h2>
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
              <div className={shared.formGroup}>
                <label>Description</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <button type="submit" className={shared.submitBtn}>Create</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
