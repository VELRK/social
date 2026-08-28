"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Followup {
  id: string;
  type: string;
  notes: string | null;
  scheduledAt: string;
  status: string;
}

export default function FollowupsPage() {
  const [items, setItems] = useState<Followup[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ type: "general", notes: "", scheduledAt: "" });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const result = await apiFetch<Followup[]>("/followups");
    if (result.success && result.data) setItems(result.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const result = await apiFetch("/followups", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
      }),
    });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to create follow-up");
      return;
    }
    setShowForm(false);
    setForm({ type: "general", notes: "", scheduledAt: "" });
    load();
  }

  async function markComplete(id: string) {
    await apiFetch(`/followups/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "completed" }),
    });
    load();
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/crm/followups" title="Follow-ups" subtitle="Scheduled outreach and reminders">
        <button className={shared.primaryBtn} onClick={() => setShowForm(true)}>Schedule follow-up</button>
      </ModuleHeader>

      {items.length === 0 ? (
        <div className={styles.empty}>No follow-ups scheduled.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr><th>Type</th><th>Notes</th><th>Scheduled</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {items.map((f) => (
              <tr key={f.id}>
                <td>{f.type}</td>
                <td>{f.notes ?? "—"}</td>
                <td>{new Date(f.scheduledAt).toLocaleString()}</td>
                <td><span className={`${styles.badge} ${styles.badgePending}`}>{f.status}</span></td>
                <td>
                  {f.status === "pending" && (
                    <button
                      className={shared.secondaryBtn}
                      style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}
                      onClick={() => markComplete(f.id)}
                    >
                      Done
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <div className={styles.modal} onClick={() => setShowForm(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>Schedule follow-up</h2>
            {error && <div className={shared.error}>{error}</div>}
            <form onSubmit={handleCreate}>
              <div className={shared.formGroup}>
                <label>Type</label>
                <input value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} />
              </div>
              <div className={shared.formGroup}>
                <label>Notes</label>
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className={shared.formGroup}>
                <label>Scheduled at</label>
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                  required
                />
              </div>
              <button type="submit" className={shared.submitBtn}>Schedule</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
