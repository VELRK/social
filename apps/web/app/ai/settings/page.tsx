"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface AISettings {
  provider: string;
  model: string | null;
  systemPrompt: string | null;
  temperature: number;
  maxTokens: number;
}

export default function AISettingsPage() {
  const [settings, setSettings] = useState<AISettings | null>(null);
  const [form, setForm] = useState({
    provider: "mock",
    model: "",
    systemPrompt: "",
    temperature: "0.7",
    maxTokens: "1024",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<AISettings>("/ai/settings").then((result) => {
      if (result.success && result.data) {
        setSettings(result.data);
        setForm({
          provider: result.data.provider,
          model: result.data.model ?? "",
          systemPrompt: result.data.systemPrompt ?? "",
          temperature: String(result.data.temperature),
          maxTokens: String(result.data.maxTokens),
        });
      }
    });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const result = await apiFetch("/ai/settings", {
      method: "PATCH",
      body: JSON.stringify({
        provider: form.provider,
        model: form.model || null,
        systemPrompt: form.systemPrompt || null,
        temperature: Number(form.temperature),
        maxTokens: Number(form.maxTokens),
      }),
    });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to save settings");
      return;
    }
    setMessage("Settings saved");
  }

  if (!settings) {
    return (
      <DashboardLayout>
        <div className={styles.empty}>Loading...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/ai/settings" title="AI Settings" subtitle="Model, prompts, and agent behavior" />

      {error && <div className={shared.error}>{error}</div>}
      {message && <div style={{ color: "var(--success)", marginBottom: "1rem", fontSize: "0.875rem" }}>{message}</div>}

      <form onSubmit={handleSave} style={{ maxWidth: "560px" }}>
        <div className={shared.formGroup}>
          <label>Provider</label>
          <select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
            <option value="mock">Mock (dev)</option>
            <option value="ollama">Ollama (local)</option>
            <option value="openai">OpenAI</option>
            <option value="gemini">Google Gemini</option>
          </select>
        </div>
        <div className={shared.formGroup}>
          <label>Model (optional)</label>
          <input
            placeholder="e.g. gpt-4o-mini, llama3.2, gemini-2.0-flash"
            value={form.model}
            onChange={(e) => setForm({ ...form, model: e.target.value })}
          />
        </div>
        <div className={shared.row}>
          <div className={shared.formGroup}>
            <label>Temperature</label>
            <input
              type="number"
              min="0"
              max="2"
              step="0.1"
              value={form.temperature}
              onChange={(e) => setForm({ ...form, temperature: e.target.value })}
            />
          </div>
          <div className={shared.formGroup}>
            <label>Max tokens</label>
            <input
              type="number"
              min="100"
              max="8192"
              value={form.maxTokens}
              onChange={(e) => setForm({ ...form, maxTokens: e.target.value })}
            />
          </div>
        </div>
        <div className={shared.formGroup}>
          <label>System prompt</label>
          <textarea
            rows={6}
            value={form.systemPrompt}
            onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
            style={{ width: "100%", padding: "0.625rem", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: "8px", color: "var(--text)" }}
          />
        </div>
        <button type="submit" className={shared.submitBtn}>Save settings</button>
      </form>
    </DashboardLayout>
  );
}
