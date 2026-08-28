"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { ConnectHub } from "@/components/ConnectHub";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Conversation {
  id: string;
  channel: string;
  status: string;
  lastMessageAt: string | null;
  customerId: string | null;
}

interface Message {
  id: string;
  content: string;
  direction: string;
  senderType: string;
  createdAt: string;
}

export default function ConversationsPage() {
  const [items, setItems] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ channel: "website", content: "" });

  const load = useCallback(async () => {
    const result = await apiFetch<Conversation[]>("/conversations");
    if (result.success && result.data) setItems(result.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function openConversation(conv: Conversation) {
    setSelected(conv);
    const result = await apiFetch<Message[]>(`/conversations/${conv.id}/messages`);
    if (result.success && result.data) setMessages(result.data);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const result = await apiFetch<Conversation>("/conversations", {
      method: "POST",
      body: JSON.stringify({ channel: form.channel }),
    });
    if (result.success && result.data) {
      if (form.content) {
        await apiFetch(`/conversations/${result.data.id}/messages`, {
          method: "POST",
          body: JSON.stringify({ content: form.content, direction: "outbound" }),
        });
      }
      setShowForm(false);
      setForm({ channel: "website", content: "" });
      load();
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !newMessage.trim()) return;
    await apiFetch(`/conversations/${selected.id}/messages`, {
      method: "POST",
      body: JSON.stringify({ content: newMessage, direction: "outbound" }),
    });
    setNewMessage("");
    openConversation(selected);
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/crm/conversations" title="Conversations" subtitle="Omnichannel inbox — WhatsApp, Instagram, web">
        <button className={shared.primaryBtn} onClick={() => setShowForm(true)}>New conversation</button>
      </ModuleHeader>

      <ConnectHub variant="compact" />

      <div className={`${styles.conversationGrid} ${selected ? styles.conversationGridSplit : ""}`}>
        {items.length === 0 ? (
          <div className={styles.empty}>No conversations yet.</div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr><th>Channel</th><th>Status</th><th>Last message</th></tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => openConversation(c)}
                  className={selected?.id === c.id ? styles.rowSelected : undefined}
                  style={{ cursor: "pointer" }}
                >
                  <td>{c.channel}</td>
                  <td><span className={`${styles.badge} ${styles.badgeOpen}`}>{c.status}</span></td>
                  <td>{c.lastMessageAt ? new Date(c.lastMessageAt).toLocaleString() : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {selected && (
          <div className={shared.statCard}>
            <h3 style={{ marginBottom: "0.5rem" }}>{selected.channel} conversation</h3>
            <div className={styles.messageList}>
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`${styles.messageBubble} ${
                    m.direction === "inbound" ? styles.messageInbound : styles.messageOutbound
                  }`}
                >
                  {m.content}
                  <div className={styles.messageMeta}>
                    {m.senderType} · {new Date(m.createdAt).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendMessage} style={{ marginTop: "1rem", display: "flex", gap: "0.5rem" }}>
              <input
                className={styles.searchInput}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
              />
              <button type="submit" className={shared.primaryBtn} style={{ whiteSpace: "nowrap" }}>Send</button>
            </form>
          </div>
        )}
      </div>

      {showForm && (
        <div className={styles.modal} onClick={() => setShowForm(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>New conversation</h2>
            <form onSubmit={handleCreate}>
              <div className={shared.formGroup}>
                <label>Channel</label>
                <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
                  <option value="website">Website</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                </select>
              </div>
              <div className={shared.formGroup}>
                <label>Initial message (optional)</label>
                <input value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
              </div>
              <button type="submit" className={shared.submitBtn}>Create</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
