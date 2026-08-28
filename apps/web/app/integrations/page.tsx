"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import { ConnectHub } from "@/components/ConnectHub";
import styles from "../dashboard/dashboard.module.css";
import shared from "../page.module.css";

interface Integration {
  id: string;
  provider: string;
  name: string;
  status: string;
  hasCredentials: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
}

interface CommerceSettings {
  commerceMode: "native" | "connected";
  activeIntegrationId: string | null;
  activeIntegration: Integration | null;
}

const PROVIDERS = [
  { value: "meta_leads", label: "Meta Lead Ads (Facebook / Instagram)" },
  { value: "whatsapp_business", label: "WhatsApp Business API" },
  { value: "razorpay", label: "Razorpay Payments" },
  { value: "shopify", label: "Shopify" },
  { value: "woocommerce", label: "WooCommerce" },
  { value: "external_crm", label: "External CRM" },
  { value: "gym_software", label: "Gym Software" },
  { value: "custom_api", label: "Custom API" },
];

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [settings, setSettings] = useState<CommerceSettings | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    provider: "shopify",
    name: "",
    apiUrl: "",
    apiKey: "",
    shopDomain: "",
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function load() {
    apiFetch<Integration[]>("/integrations").then((r) => {
      if (r.success && r.data) setIntegrations(r.data);
    });
    apiFetch<CommerceSettings>("/integrations/commerce/settings").then((r) => {
      if (r.success && r.data) setSettings(r.data);
    });
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const result = await apiFetch<Integration>("/integrations", {
      method: "POST",
      body: JSON.stringify({
        provider: form.provider,
        name: form.name,
        credentials: {
          apiUrl: form.apiUrl || undefined,
          apiKey: form.apiKey || undefined,
          shopDomain: form.shopDomain || undefined,
        },
        config: { syncProducts: true, syncOrders: true },
      }),
    });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to create integration");
      return;
    }
    setShowForm(false);
    setForm({ provider: "shopify", name: "", apiUrl: "", apiKey: "", shopDomain: "" });
    load();
  }

  async function testIntegration(id: string) {
    setMessage("");
    const result = await apiFetch<{ ok: boolean; message: string }>(`/integrations/${id}/test`, { method: "POST" });
    if (result.success && result.data) {
      setMessage(result.data.message);
    } else {
      setError(result.error?.message ?? "Test failed");
    }
    load();
  }

  async function setCommerceMode(mode: "native" | "connected", integrationId?: string) {
    setError("");
    const result = await apiFetch<CommerceSettings>("/integrations/commerce/settings", {
      method: "PATCH",
      body: JSON.stringify({
        commerceMode: mode,
        activeIntegrationId: mode === "connected" ? integrationId ?? null : null,
      }),
    });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to update commerce mode");
      return;
    }
    setSettings(result.data ?? null);
    setMessage(`Commerce mode set to ${mode}`);
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/integrations" title="Integrations" subtitle="Shopify, WooCommerce, and external connectors">
        <button type="button" className={shared.primaryBtn} onClick={() => setShowForm(!showForm)}>
          {showForm ? "Cancel" : "Add Integration"}
        </button>
      </ModuleHeader>

      <ConnectHub
        variant="full"
        title="Social & messaging connections"
        subtitle="Same connections as Channels — WhatsApp direct app, Instagram, Facebook, YouTube, Meta Lead Ads"
      />

      {error && <div className={shared.error}>{error}</div>}
      {message && <div style={{ color: "var(--success)", marginBottom: "1rem", fontSize: "0.875rem" }}>{message}</div>}

      {settings && (
        <div style={{ marginBottom: "2rem", padding: "1rem", background: "var(--surface)", borderRadius: "12px", border: "1px solid var(--border)" }}>
          <h2 style={{ fontSize: "1rem", marginBottom: "0.75rem" }}>Commerce mode</h2>
          <p style={{ fontSize: "0.875rem", color: "var(--muted)", marginBottom: "1rem" }}>
            <strong>Native</strong> uses your built-in catalog and orders in MySQL.
            <strong> Connected</strong> routes catalog and order lookups through an external connector.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className={shared.secondaryBtn}
              onClick={() => setCommerceMode("native")}
              style={settings.commerceMode === "native" ? { borderColor: "var(--primary)" } : undefined}
            >
              Native mode {settings.commerceMode === "native" ? "✓" : ""}
            </button>
            {integrations.filter((i) => i.status === "active").map((i) => (
              <button
                key={i.id}
                type="button"
                className={shared.secondaryBtn}
                onClick={() => setCommerceMode("connected", i.id)}
                style={settings.activeIntegrationId === i.id ? { borderColor: "var(--primary)" } : undefined}
              >
                Connected: {i.name} {settings.activeIntegrationId === i.id ? "✓" : ""}
              </button>
            ))}
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} style={{ marginBottom: "1.5rem", maxWidth: "560px" }}>
          <div className={shared.row}>
            <div className={shared.formGroup}>
              <label>Provider</label>
              <select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className={shared.formGroup}>
              <label>Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
          </div>
          <div className={shared.formGroup}>
            <label>API URL (optional)</label>
            <input value={form.apiUrl} onChange={(e) => setForm({ ...form, apiUrl: e.target.value })} placeholder="https://..." />
          </div>
          <div className={shared.row}>
            <div className={shared.formGroup}>
              <label>API Key</label>
              <input value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} />
            </div>
            <div className={shared.formGroup}>
              <label>Shop domain</label>
              <input value={form.shopDomain} onChange={(e) => setForm({ ...form, shopDomain: e.target.value })} placeholder="mystore.myshopify.com" />
            </div>
          </div>
          <button type="submit" className={shared.submitBtn}>Create integration</button>
        </form>
      )}

      <table className={styles.table}>
        <thead>
          <tr>
            <th>Name</th>
            <th>Provider</th>
            <th>Status</th>
            <th>Last synced</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {integrations.length === 0 && (
            <tr><td colSpan={5} className={styles.empty}>No integrations configured. Add Shopify, WooCommerce, or a custom API.</td></tr>
          )}
          {integrations.map((i) => (
            <tr key={i.id}>
              <td>{i.name}</td>
              <td>{i.provider}</td>
              <td>
                <span className={`${styles.badge} ${i.status === "active" ? styles.badgeActive : styles.badgePending}`}>
                  {i.status}
                </span>
              </td>
              <td>{i.lastSyncedAt ? new Date(i.lastSyncedAt).toLocaleString() : "—"}</td>
              <td>
                <button type="button" className={shared.secondaryBtn} onClick={() => testIntegration(i.id)}>
                  Test connection
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </DashboardLayout>
  );
}
