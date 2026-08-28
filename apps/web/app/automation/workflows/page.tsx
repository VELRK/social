"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  triggerType: string;
  status: string;
  nodeCount: number;
}

interface Execution {
  id: string;
  workflowId: string;
  triggerEvent: string;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

const TRIGGERS = [
  { value: "message.received", label: "Message received" },
  { value: "order.created", label: "Order created" },
  { value: "order.paid", label: "Order paid" },
  { value: "lead.created", label: "Lead created" },
  { value: "conversation.handoff", label: "Human handoff requested" },
];

const PRESETS = [
  {
    name: "Handoff on human request",
    triggerType: "conversation.handoff",
    nodes: [
      { nodeType: "action", config: { action: "handoff", notes: "Customer requested a human agent" } },
      { nodeType: "action", config: { action: "create_task", title: "Handle handoff", priority: "high" } },
    ],
  },
  {
    name: "Follow up after order paid",
    triggerType: "order.paid",
    nodes: [
      { nodeType: "action", config: { action: "create_followup", delayHours: 24, notes: "Post-purchase check-in" } },
    ],
  },
  {
    name: "Task on new lead",
    triggerType: "lead.created",
    nodes: [
      { nodeType: "action", config: { action: "create_task", title: "Contact new lead", priority: "high" } },
    ],
  },
];

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", triggerType: "message.received", preset: "" });
  const [error, setError] = useState("");

  function load() {
    apiFetch<Workflow[]>("/workflows").then((r) => {
      if (r.success && r.data) setWorkflows(r.data);
    });
    apiFetch<Execution[]>("/workflows/executions?limit=20").then((r) => {
      if (r.success && r.data) setExecutions(r.data);
    });
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const preset = PRESETS.find((p) => p.name === form.preset);
    const result = await apiFetch("/workflows", {
      method: "POST",
      body: JSON.stringify({
        name: form.name || preset?.name || "New workflow",
        triggerType: preset?.triggerType ?? form.triggerType,
        status: "active",
        nodes: preset?.nodes ?? [],
      }),
    });

    if (!result.success) {
      setError(result.error?.message ?? "Failed to create workflow");
      return;
    }

    setShowForm(false);
    setForm({ name: "", triggerType: "message.received", preset: "" });
    load();
  }

  async function toggleStatus(w: Workflow) {
    await apiFetch(`/workflows/${w.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: w.status === "active" ? "inactive" : "active" }),
    });
    load();
  }

  async function testWorkflow(id: string) {
    await apiFetch(`/workflows/${id}/test`, {
      method: "POST",
      body: JSON.stringify({
        context: {
          conversationId: "00000000-0000-4000-8000-000000000099",
          customerId: "00000000-0000-4000-8000-000000000098",
          messageText: "I need help from a human agent",
          channel: "website",
        },
      }),
    });
    load();
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/automation/workflows" title="Automation" subtitle="Workflows and event-driven actions">
        <button type="button" className={shared.primaryBtn} onClick={() => setShowForm(!showForm)}>
          {showForm ? "Cancel" : "New Workflow"}
        </button>
      </ModuleHeader>

      {error && <div className={shared.error}>{error}</div>}

      {showForm && (
        <form onSubmit={handleCreate} style={{ marginBottom: "1.5rem", maxWidth: "560px" }}>
          <div className={shared.formGroup}>
            <label>Preset (optional)</label>
            <select value={form.preset} onChange={(e) => setForm({ ...form, preset: e.target.value })}>
              <option value="">Custom workflow</option>
              {PRESETS.map((p) => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className={shared.formGroup}>
            <label>Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Workflow name" />
          </div>
          {!form.preset && (
            <div className={shared.formGroup}>
              <label>Trigger</label>
              <select value={form.triggerType} onChange={(e) => setForm({ ...form, triggerType: e.target.value })}>
                {TRIGGERS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          )}
          <button type="submit" className={shared.submitBtn}>Create workflow</button>
        </form>
      )}

      <h2 style={{ fontSize: "1.125rem", marginBottom: "1rem" }}>Workflows</h2>
      <table className={styles.table} style={{ marginBottom: "2rem" }}>
        <thead>
          <tr>
            <th>Name</th>
            <th>Trigger</th>
            <th>Nodes</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {workflows.length === 0 && (
            <tr><td colSpan={5} className={styles.empty}>No workflows yet. Create one from a preset or custom trigger.</td></tr>
          )}
          {workflows.map((w) => (
            <tr key={w.id}>
              <td>{w.name}</td>
              <td><code>{w.triggerType}</code></td>
              <td>{w.nodeCount}</td>
              <td>
                <span className={`${styles.badge} ${w.status === "active" ? styles.badgeActive : styles.badgePending}`}>
                  {w.status}
                </span>
              </td>
              <td style={{ display: "flex", gap: "0.5rem" }}>
                <button type="button" className={shared.secondaryBtn} onClick={() => toggleStatus(w)}>
                  {w.status === "active" ? "Disable" : "Enable"}
                </button>
                <button type="button" className={shared.secondaryBtn} onClick={() => testWorkflow(w.id)}>Test</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ fontSize: "1.125rem", marginBottom: "1rem" }}>Recent executions</h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Trigger</th>
            <th>Status</th>
            <th>Time</th>
            <th>Error</th>
          </tr>
        </thead>
        <tbody>
          {executions.length === 0 && (
            <tr><td colSpan={4} className={styles.empty}>No executions yet.</td></tr>
          )}
          {executions.map((e) => (
            <tr key={e.id}>
              <td><code>{e.triggerEvent}</code></td>
              <td>
                <span className={`${styles.badge} ${e.status === "completed" ? styles.badgeActive : e.status === "failed" ? styles.badgePending : ""}`}>
                  {e.status}
                </span>
              </td>
              <td>{new Date(e.createdAt).toLocaleString()}</td>
              <td style={{ color: "var(--error)", fontSize: "0.8125rem" }}>{e.errorMessage ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DashboardLayout>
  );
}
