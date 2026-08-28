"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueAt: string | null;
}

export default function TasksPage() {
  const [items, setItems] = useState<Task[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", priority: "medium" });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const result = await apiFetch<Task[]>("/tasks");
    if (result.success && result.data) setItems(result.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const result = await apiFetch("/tasks", { method: "POST", body: JSON.stringify(form) });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to create task");
      return;
    }
    setShowForm(false);
    setForm({ title: "", description: "", priority: "medium" });
    load();
  }

  async function markComplete(taskId: string) {
    await apiFetch(`/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "completed" }),
    });
    load();
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/crm/tasks" title="Tasks" subtitle="Team to-dos and assignments">
        <button className={shared.primaryBtn} onClick={() => setShowForm(true)}>Add task</button>
      </ModuleHeader>

      {items.length === 0 ? (
        <div className={styles.empty}>No tasks yet.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr><th>Title</th><th>Priority</th><th>Status</th><th>Due</th><th></th></tr>
          </thead>
          <tbody>
            {items.map((t) => (
              <tr key={t.id}>
                <td>{t.title}</td>
                <td>{t.priority}</td>
                <td><span className={`${styles.badge} ${styles.badgePending}`}>{t.status}</span></td>
                <td>{t.dueAt ? new Date(t.dueAt).toLocaleDateString() : "—"}</td>
                <td>
                  {t.status !== "completed" && (
                    <button
                      className={shared.secondaryBtn}
                      style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}
                      onClick={() => markComplete(t.id)}
                    >
                      Complete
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
            <h2>New task</h2>
            {error && <div className={shared.error}>{error}</div>}
            <form onSubmit={handleCreate}>
              <div className={shared.formGroup}>
                <label>Title</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
              </div>
              <div className={shared.formGroup}>
                <label>Description</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className={shared.formGroup}>
                <label>Priority</label>
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <button type="submit" className={shared.submitBtn}>Create</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
