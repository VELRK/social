"use client";

import { useEffect, useRef, useState } from "react";
import { getVisitorId, widgetFetch } from "@/lib/widget-api";
import styles from "./widget.module.css";

interface WidgetConfig {
  businessName: string;
  welcomeMessage: string;
  autoReply: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
}

export default function WebsiteWidgetPage({ params }: { params: Promise<{ key: string }> }) {
  const [widgetKey, setWidgetKey] = useState<string | null>(null);
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    params.then((p) => setWidgetKey(p.key));
  }, [params]);

  useEffect(() => {
    if (!widgetKey) return;
    widgetFetch<WidgetConfig>(widgetKey, "").then((result) => {
      if (result.success && result.data) {
        setConfig(result.data);
        setMessages([{ id: "welcome", role: "system", content: result.data.welcomeMessage }]);
      } else {
        setError(result.error?.message ?? "Widget not found");
      }
    });
  }, [widgetKey]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!widgetKey || !input.trim() || loading) return;

    const text = input.trim();
    setInput("");
    setLoading(true);
    setError("");

    const userMsg: ChatMessage = { id: `user-${Date.now()}`, role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);

    const result = await widgetFetch<{
      conversationId: string;
      aiReply?: string;
    }>(widgetKey, "/messages", {
      method: "POST",
      body: JSON.stringify({
        visitorId: getVisitorId(),
        conversationId,
        text,
      }),
    });

    setLoading(false);

    if (!result.success || !result.data) {
      setError(result.error?.message ?? "Failed to send message");
      return;
    }

    setConversationId(result.data.conversationId);
    if (result.data.aiReply) {
      setMessages((prev) => [
        ...prev,
        { id: `ai-${Date.now()}`, role: "assistant", content: result.data!.aiReply! },
      ]);
    }
  }

  if (error && !config) {
    return <div className={styles.errorPage}>{error}</div>;
  }

  if (!config) {
    return <div className={styles.loading}>Loading chat...</div>;
  }

  return (
    <div className={styles.widget}>
      <header className={styles.header}>
        <h1>{config.businessName}</h1>
        <p>We typically reply instantly</p>
      </header>

      <div className={styles.messages}>
        {messages.map((m) => (
          <div
            key={m.id}
            className={`${styles.bubble} ${
              m.role === "user" ? styles.bubbleUser : m.role === "system" ? styles.bubbleSystem : styles.bubbleBot
            }`}
          >
            {m.content}
          </div>
        ))}
        {loading && <div className={`${styles.bubble} ${styles.bubbleBot}`}>Typing...</div>}
        <div ref={bottomRef} />
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <form onSubmit={handleSend} className={styles.inputRow}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message..."
          disabled={loading}
        />
        <button type="submit" disabled={loading || !input.trim()}>Send</button>
      </form>
    </div>
  );
}
