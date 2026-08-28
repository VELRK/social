"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Job {
  id: string;
  jobType: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string;
}

export default function JobsPage() {
  const [items, setItems] = useState<Job[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    const result = await apiFetch<Job[]>(`/jobs?${params}`);
    if (result.success && result.data) setItems(result.data);
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function handleRetry(jobId: string) {
    setMessage("");
    const result = await apiFetch(`/jobs/${jobId}/retry`, { method: "POST" });
    if (!result.success) {
      setMessage(result.error?.message ?? "Retry failed");
      return;
    }
    setMessage("Job retried successfully");
    load();
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/commerce/jobs" title="Background Jobs" subtitle="Async processing queue" />

      <div className={styles.toolbar}>
        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {message && (
        <div style={{ color: "var(--success)", fontSize: "0.875rem", marginBottom: "1rem" }}>{message}</div>
      )}

      {items.length === 0 ? (
        <div className={styles.empty}>No background jobs found.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Type</th>
              <th>Status</th>
              <th>Attempts</th>
              <th>Error</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((j) => (
              <tr key={j.id}>
                <td>{j.jobType}</td>
                <td>
                  <span className={`${styles.badge} ${j.status === "completed" ? styles.badgeActive : j.status === "failed" ? styles.badgePending : ""}`}>
                    {j.status}
                  </span>
                </td>
                <td>{j.attempts}/{j.maxAttempts}</td>
                <td style={{ fontSize: "0.75rem", maxWidth: "200px" }}>{j.lastError ?? "—"}</td>
                <td>{new Date(j.createdAt).toLocaleString()}</td>
                <td>
                  {j.status === "failed" && j.attempts < j.maxAttempts && (
                    <button className={shared.secondaryBtn} onClick={() => handleRetry(j.id)}>Retry</button>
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
