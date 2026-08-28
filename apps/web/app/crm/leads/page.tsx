"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { ConnectHub } from "@/components/ConnectHub";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Lead {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  status: string;
}

export default function LeadsPage() {
  const [items, setItems] = useState<Lead[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    const result = await apiFetch<Lead[]>(`/leads?${params}`);
    if (result.success && result.data) setItems(result.data);
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const result = await apiFetch("/leads", { method: "POST", body: JSON.stringify(form) });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to create lead");
      return;
    }
    setShowForm(false);
    setForm({ firstName: "", lastName: "", email: "", phone: "" });
    load();
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/crm/leads" title="Leads" subtitle="Social and sales pipeline">
        <button className={shared.primaryBtn} onClick={() => setShowForm(true)}>Add lead</button>
      </ModuleHeader>

      <ConnectHub
        variant="compact"
      />

      <div className={styles.toolbar}>
        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="qualified">Qualified</option>
          <option value="converted">Converted</option>
          <option value="lost">Lost</option>
        </select>
      </div>

      {items.length === 0 ? (
        <div className={styles.empty}>No leads yet.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Phone</th><th>Status</th></tr>
          </thead>
          <tbody>
            {items.map((l) => (
              <tr key={l.id}>
                <td>{[l.firstName, l.lastName].filter(Boolean).join(" ") || "—"}</td>
                <td>{l.email ?? "—"}</td>
                <td>{l.phone ?? "—"}</td>
                <td><span className={`${styles.badge} ${styles.badgeNew}`}>{l.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <div className={styles.modal} onClick={() => setShowForm(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>New lead</h2>
            {error && <div className={shared.error}>{error}</div>}
            <form onSubmit={handleCreate}>
              <div className={shared.row}>
                <div className={shared.formGroup}>
                  <label>First name</label>
                  <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                </div>
                <div className={shared.formGroup}>
                  <label>Last name</label>
                  <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                </div>
              </div>
              <div className={shared.formGroup}>
                <label>Email</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className={shared.formGroup}>
                <label>Phone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <button type="submit" className={shared.submitBtn}>Create</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
