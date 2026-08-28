"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "@/app/dashboard/dashboard.module.css";
import hub from "@/components/connect-hub.module.css";
import shared from "@/app/page.module.css";

interface Template {
  id: string;
  name: string;
  metaTemplateName: string;
  language: string;
  category: string;
  status: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  variables: string[];
  isSystem: boolean;
}

interface Campaign {
  id: string;
  name: string;
  status: string;
  audienceType: string;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  template?: Template;
  recipients?: Recipient[];
}

interface Recipient {
  id: string;
  phone: string;
  recipientName: string | null;
  status: string;
  externalMessageId: string | null;
  errorMessage: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
}

type Tab = "templates" | "campaigns" | "create";

export default function WhatsAppCampaignsPage() {
  const [tab, setTab] = useState<Tab>("templates");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [newTemplate, setNewTemplate] = useState({
    name: "",
    metaTemplateName: "",
    category: "UTILITY",
    bodyText: "Hi {{1}}, your message here.",
    variables: "first_name",
  });

  const [newCampaign, setNewCampaign] = useState({
    name: "",
    templateId: "",
    audienceType: "all_customers",
  });

  const loadTemplates = useCallback(async () => {
    const res = await apiFetch<Template[]>("/campaigns/templates");
    if (res.success && res.data) setTemplates(res.data);
  }, []);

  const loadCampaigns = useCallback(async () => {
    const res = await apiFetch<Campaign[]>("/campaigns?limit=50");
    if (res.success && res.data) setCampaigns(res.data);
  }, []);

  useEffect(() => {
    loadTemplates();
    loadCampaigns();
  }, [loadTemplates, loadCampaigns]);

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await apiFetch<Template>("/campaigns/templates", {
      method: "POST",
      body: JSON.stringify({
        name: newTemplate.name,
        metaTemplateName: newTemplate.metaTemplateName,
        category: newTemplate.category,
        bodyText: newTemplate.bodyText,
        variables: newTemplate.variables.split(",").map((v) => v.trim()).filter(Boolean),
      }),
    });
    if (!res.success) {
      setError(res.error?.message ?? "Failed to create template");
      return;
    }
    setMessage("Template submitted for Meta approval");
    setNewTemplate({ name: "", metaTemplateName: "", category: "UTILITY", bodyText: "Hi {{1}}", variables: "first_name" });
    loadTemplates();
    setTab("templates");
  }

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await apiFetch<Campaign>("/campaigns", {
      method: "POST",
      body: JSON.stringify(newCampaign),
    });
    setLoading(false);
    if (!res.success || !res.data) {
      setError(res.error?.message ?? "Failed to create campaign");
      return;
    }
    setMessage(`Campaign "${res.data.name}" created with ${res.data.totalRecipients} recipients`);
    setNewCampaign({ name: "", templateId: "", audienceType: "all_customers" });
    loadCampaigns();
    setTab("campaigns");
  }

  async function sendCampaign(id: string) {
    setError("");
    setLoading(true);
    const res = await apiFetch<Campaign>(`/campaigns/${id}/send`, { method: "POST" });
    setLoading(false);
    if (!res.success) {
      setError(res.error?.message ?? "Send failed");
      return;
    }
    setMessage("Campaign sent — check tracking below");
    loadCampaigns();
    if (res.data) openCampaign(id);
  }

  async function openCampaign(id: string) {
    const res = await apiFetch<Campaign>(`/campaigns/${id}`);
    if (res.success && res.data) {
      setSelectedCampaign(res.data);
      setTab("campaigns");
    }
  }

  return (
    <DashboardLayout>
      <ModuleHeader
        path="/marketing/whatsapp"
        title="WhatsApp Campaigns"
        subtitle="Create templates, send bulk campaigns, track delivery & reads"
      />

      {error && <div className={shared.error}>{error}</div>}
      {message && <div style={{ color: "var(--brand-700)", marginBottom: "1rem", fontSize: "0.875rem" }}>{message}</div>}

      <div className={styles.toolbar}>
        {(["templates", "campaigns", "create"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            className={tab === t ? shared.primaryBtn : shared.secondaryBtn}
            onClick={() => { setTab(t); setSelectedCampaign(null); setMessage(""); }}
          >
            {t === "templates" ? "Templates" : t === "campaigns" ? "Campaigns & Tracking" : "New Campaign"}
          </button>
        ))}
      </div>

      {tab === "templates" && (
        <div className={hub.platformGrid}>
          {templates.map((tpl) => (
            <div key={tpl.id} className={`${hub.platformCard} ${tpl.status === "approved" ? hub.platformCardConnected : ""}`}>
              <div className={hub.platformCardHeader}>
                <div className={hub.platformIcon} style={{ background: "#25D366", width: 40, height: 40, fontSize: 11 }}>WA</div>
                <div>
                  <div className={hub.platformCardTitle}>{tpl.name}</div>
                  <div className={hub.platformCardDesc}>
                    <code>{tpl.metaTemplateName}</code> · {tpl.category} · {tpl.language}
                  </div>
                </div>
              </div>
              {tpl.headerText && <p style={{ fontSize: "0.8125rem", fontWeight: 600 }}>{tpl.headerText}</p>}
              <p style={{ fontSize: "0.8125rem", color: "var(--ink-700)", lineHeight: 1.5 }}>{tpl.bodyText}</p>
              {tpl.footerText && <p style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{tpl.footerText}</p>}
              <div className={hub.featureTags}>
                {tpl.variables.map((v) => (
                  <span key={v} className={hub.featureTag}>{`{{${v}}}`}</span>
                ))}
                <span className={hub.featureTag}>{tpl.status}</span>
                {tpl.isSystem && <span className={hub.featureTag}>Basic template</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "create" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
          <form onSubmit={handleCreateCampaign} className={styles.panel} style={{ padding: "1.25rem" }}>
            <h3 style={{ marginBottom: "1rem", fontSize: "1rem" }}>Send campaign</h3>
            <div className={shared.formGroup}>
              <label>Campaign name</label>
              <input required value={newCampaign.name} onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })} placeholder="August promo blast" />
            </div>
            <div className={shared.formGroup}>
              <label>Template</label>
              <select required value={newCampaign.templateId} onChange={(e) => setNewCampaign({ ...newCampaign, templateId: e.target.value })}>
                <option value="">Select template</option>
                {templates.filter((t) => t.status === "approved").map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className={shared.formGroup}>
              <label>Audience</label>
              <select value={newCampaign.audienceType} onChange={(e) => setNewCampaign({ ...newCampaign, audienceType: e.target.value })}>
                <option value="all_customers">All customers (with phone)</option>
                <option value="leads">All leads (with phone)</option>
              </select>
            </div>
            <button type="submit" className={shared.submitBtn} disabled={loading}>
              {loading ? "Creating…" : "Create campaign"}
            </button>
          </form>

          <form onSubmit={handleCreateTemplate} className={styles.panel} style={{ padding: "1.25rem" }}>
            <h3 style={{ marginBottom: "1rem", fontSize: "1rem" }}>Create custom template</h3>
            <div className={shared.formGroup}>
              <label>Display name</label>
              <input required value={newTemplate.name} onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })} />
            </div>
            <div className={shared.formGroup}>
              <label>Meta template name (lowercase_underscore)</label>
              <input required pattern="[a-z0-9_]+" value={newTemplate.metaTemplateName} onChange={(e) => setNewTemplate({ ...newTemplate, metaTemplateName: e.target.value })} />
            </div>
            <div className={shared.formGroup}>
              <label>Category</label>
              <select value={newTemplate.category} onChange={(e) => setNewTemplate({ ...newTemplate, category: e.target.value })}>
                <option value="UTILITY">Utility</option>
                <option value="MARKETING">Marketing</option>
                <option value="AUTHENTICATION">Authentication</option>
              </select>
            </div>
            <div className={shared.formGroup}>
              <label>Body text (use {'{{1}}'} for variables)</label>
              <textarea required rows={4} value={newTemplate.bodyText} onChange={(e) => setNewTemplate({ ...newTemplate, bodyText: e.target.value })} />
            </div>
            <div className={shared.formGroup}>
              <label>Variable names (comma-separated)</label>
              <input value={newTemplate.variables} onChange={(e) => setNewTemplate({ ...newTemplate, variables: e.target.value })} placeholder="first_name, order_number" />
            </div>
            <button type="submit" className={shared.secondaryBtn}>Submit template</button>
          </form>
        </div>
      )}

      {tab === "campaigns" && (
        <>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Template</th>
                <th>Audience</th>
                <th>Status</th>
                <th>Sent</th>
                <th>Delivered</th>
                <th>Failed</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length === 0 && (
                <tr><td colSpan={8} className={styles.empty}>No campaigns yet — create one from New Campaign tab</td></tr>
              )}
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.template?.name ?? "—"}</td>
                  <td>{c.audienceType.replace(/_/g, " ")} ({c.totalRecipients})</td>
                  <td>
                    <span className={`${styles.badge} ${c.status === "completed" ? styles.badgeActive : styles.badgePending}`}>
                      {c.status}
                    </span>
                  </td>
                  <td>{c.sentCount}</td>
                  <td>{c.deliveredCount}</td>
                  <td>{c.failedCount}</td>
                  <td style={{ display: "flex", gap: "0.5rem" }}>
                    {(c.status === "draft" || c.status === "scheduled") && (
                      <button type="button" className={shared.primaryBtn} disabled={loading} onClick={() => sendCampaign(c.id)}>Send</button>
                    )}
                    <button type="button" className={shared.secondaryBtn} onClick={() => openCampaign(c.id)}>Track</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {selectedCampaign && (
            <div className={styles.panel} style={{ marginTop: "1.5rem", padding: "1rem" }}>
              <h3 style={{ marginBottom: "0.75rem" }}>
                Tracking: {selectedCampaign.name}
              </h3>
              <div className={hub.flowDiagram}>
                <span>Total {selectedCampaign.totalRecipients}</span>
                <span className={hub.flowArrow}>→</span>
                <span>Sent {selectedCampaign.sentCount}</span>
                <span className={hub.flowArrow}>→</span>
                <span>Delivered {selectedCampaign.deliveredCount}</span>
                <span className={hub.flowArrow}>→</span>
                <span>Read {selectedCampaign.readCount}</span>
                <span className={hub.flowArrow}>→</span>
                <span>Failed {selectedCampaign.failedCount}</span>
              </div>
              <table className={styles.table}>
                <thead>
                  <tr><th>Name</th><th>Phone</th><th>Status</th><th>Message ID</th><th>Sent</th></tr>
                </thead>
                <tbody>
                  {(selectedCampaign.recipients ?? []).map((r) => (
                    <tr key={r.id}>
                      <td>{r.recipientName ?? "—"}</td>
                      <td>{r.phone}</td>
                      <td><span className={`${styles.badge} ${r.status === "delivered" || r.status === "sent" ? styles.badgeActive : r.status === "failed" ? styles.badgePending : ""}`}>{r.status}</span></td>
                      <td style={{ fontSize: "0.75rem" }}><code>{r.externalMessageId ?? "—"}</code></td>
                      <td>{r.sentAt ? new Date(r.sentAt).toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
