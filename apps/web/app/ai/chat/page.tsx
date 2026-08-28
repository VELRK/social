"use client";

import { useEffect, useRef, useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Message {
  id: string;
  role: string;
  content: string;
  metadata?: { intent?: string; tools?: string[] };
}

interface ChatResult {
  assistantMessage: Message;
  intent: string;
  confidence: number;
  selectedTools: string[];
  toolResults?: Array<{ tool: string; success: boolean; data?: unknown; error?: string }>;
}

export default function AIChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastMeta, setLastMeta] = useState<{
    intent: string;
    tools: string[];
    toolResults?: ChatResult["toolResults"];
  } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<{ id: string }>("/ai/sessions", { method: "POST", body: JSON.stringify({}) }).then((result) => {
      if (result.success && result.data) setSessionId(result.data.id);
    });
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionId || !input.trim() || loading) return;

    const content = input.trim();
    setInput("");
    setLoading(true);
    setError("");

    const tempUser: Message = { id: `temp-${Date.now()}`, role: "user", content };
    setMessages((prev) => [...prev, tempUser]);

    const result = await apiFetch<ChatResult>(`/ai/sessions/${sessionId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });

    setLoading(false);

    if (!result.success || !result.data) {
      setError(result.error?.message ?? "Failed to send message");
      return;
    }

    setMessages((prev) => [
      ...prev.filter((m) => m.id !== tempUser.id),
      { id: `user-${Date.now()}`, role: "user", content },
      result.data!.assistantMessage,
    ]);
    setLastMeta({
      intent: result.data.intent,
      tools: result.data.selectedTools,
      toolResults: result.data.toolResults,
    });
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/ai/chat" title="AI Business Agent" subtitle="Ask questions, run tools, and automate sales" />

      {lastMeta && (
        <div style={{ fontSize: "0.8125rem", color: "var(--muted)", marginBottom: "1rem" }}>
          Intent: <strong>{lastMeta.intent}</strong>
          {lastMeta.tools.length > 0 && (
            <> · Tools: {lastMeta.tools.join(", ")}</>
          )}
          {lastMeta.toolResults && lastMeta.toolResults.length > 0 && (
            <div style={{ marginTop: "0.5rem" }}>
              {lastMeta.toolResults.map((r) => (
                <span key={r.tool} style={{ marginRight: "0.75rem" }}>
                  {r.tool}: {r.success ? "✓" : "✗"}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className={styles.messageList} style={{ minHeight: "400px", maxHeight: "60vh", overflowY: "auto", marginBottom: "1rem" }}>
        {messages.length === 0 && (
          <div className={styles.empty}>Start a conversation. Try asking about products, orders, or payments.</div>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`${styles.messageBubble} ${m.role === "user" ? styles.messageOutbound : styles.messageInbound}`}
          >
            {m.content}
            {m.metadata?.intent && (
              <div className={styles.messageMeta}>intent: {m.metadata.intent}</div>
            )}
          </div>
        ))}
        {loading && (
          <div className={`${styles.messageBubble} ${styles.messageInbound}`}>Thinking...</div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <div className={shared.error}>{error}</div>}

      <form onSubmit={handleSend} className={styles.toolbar}>
        <input
          className={styles.searchInput}
          placeholder="Ask about products, orders, payments..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!sessionId || loading}
        />
        <button type="submit" className={shared.primaryBtn} disabled={!sessionId || loading || !input.trim()}>
          Send
        </button>
      </form>
    </DashboardLayout>
  );
}
