import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type {
  TenantAISettings,
  AISession,
  AIMessage,
  AIProviderName,
  AISessionStatus,
  AIMessageRole,
} from "@ai-business-saas/shared-types";

interface SettingsRow extends RowDataPacket {
  tenant_id: string;
  provider: AIProviderName;
  model: string | null;
  system_prompt: string | null;
  temperature: string;
  max_tokens: number;
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface SessionRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  conversation_id: string | null;
  customer_id: string | null;
  channel: string;
  status: AISessionStatus;
  context: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface MessageRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  session_id: string;
  role: AIMessageRole;
  content: string;
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
}

function parseJson<T>(value: string | T | null): T | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapSettings(row: SettingsRow): TenantAISettings {
  return {
    tenantId: row.tenant_id,
    provider: row.provider,
    model: row.model,
    systemPrompt: row.system_prompt,
    temperature: Number(row.temperature),
    maxTokens: row.max_tokens,
    metadata: parseJson(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSession(row: SessionRow): AISession {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    conversationId: row.conversation_id,
    customerId: row.customer_id,
    channel: row.channel,
    status: row.status,
    context: parseJson(row.context),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessage(row: MessageRow): AIMessage {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    sessionId: row.session_id,
    role: row.role,
    content: row.content,
    metadata: parseJson(row.metadata),
    createdAt: row.created_at,
  };
}

const DEFAULT_SETTINGS: Omit<TenantAISettings, "tenantId" | "createdAt" | "updatedAt"> = {
  provider: "mock",
  model: null,
  systemPrompt: "You are a helpful AI business assistant. Be concise, accurate, and professional. Never invent prices, stock levels, or order statuses.",
  temperature: 0.7,
  maxTokens: 1024,
  metadata: null,
};

export class AIRepository {
  async getSettings(tenantId: string): Promise<TenantAISettings> {
    const rows = await query<SettingsRow[]>(
      `SELECT * FROM tenant_ai_settings WHERE tenant_id = ? LIMIT 1`,
      [tenantId]
    );
    if (rows[0]) return mapSettings(rows[0]);

    await execute(
      `INSERT INTO tenant_ai_settings (tenant_id, provider, system_prompt, temperature, max_tokens)
       VALUES (?, ?, ?, ?, ?)`,
      [tenantId, DEFAULT_SETTINGS.provider, DEFAULT_SETTINGS.systemPrompt, DEFAULT_SETTINGS.temperature, DEFAULT_SETTINGS.maxTokens]
    );

    const created = await query<SettingsRow[]>(
      `SELECT * FROM tenant_ai_settings WHERE tenant_id = ? LIMIT 1`,
      [tenantId]
    );
    return mapSettings(created[0]!);
  }

  async updateSettings(tenantId: string, data: Record<string, unknown>) {
    await this.getSettings(tenantId);

    const fieldMap: Record<string, string> = {
      provider: "provider",
      model: "model",
      systemPrompt: "system_prompt",
      temperature: "temperature",
      maxTokens: "max_tokens",
      metadata: "metadata",
    };

    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(key === "metadata" ? JSON.stringify(data[key]) : (data[key] as string | number | null));
      }
    }

    if (fields.length === 0) return this.getSettings(tenantId);

    values.push(tenantId);
    await execute(`UPDATE tenant_ai_settings SET ${fields.join(", ")} WHERE tenant_id = ?`, values);
    return this.getSettings(tenantId);
  }

  async findSession(tenantId: string, sessionId: string): Promise<AISession | null> {
    const rows = await query<SessionRow[]>(
      `SELECT * FROM ai_sessions WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, sessionId]
    );
    return rows[0] ? mapSession(rows[0]) : null;
  }

  async searchSessions(tenantId: string, opts: { status?: string; page: number; limit: number }) {
    const conditions = ["tenant_id = ?"];
    const params: (string | number)[] = [tenantId];
    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }
    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM ai_sessions WHERE ${where}`, params),
      query<SessionRow[]>(
        `SELECT * FROM ai_sessions WHERE ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapSession), total: Number(countRows[0]?.total ?? 0) };
  }

  async createSession(data: {
    id: string;
    tenantId: string;
    conversationId?: string;
    customerId?: string;
    channel?: string;
  }) {
    await execute(
      `INSERT INTO ai_sessions (id, tenant_id, conversation_id, customer_id, channel)
       VALUES (?, ?, ?, ?, ?)`,
      [data.id, data.tenantId, data.conversationId ?? null, data.customerId ?? null, data.channel ?? "dashboard"]
    );
    return this.findSession(data.tenantId, data.id);
  }

  async getMessages(tenantId: string, sessionId: string): Promise<AIMessage[]> {
    const rows = await query<MessageRow[]>(
      `SELECT * FROM ai_messages WHERE tenant_id = ? AND session_id = ? ORDER BY created_at ASC`,
      [tenantId, sessionId]
    );
    return rows.map(mapMessage);
  }

  async addMessage(data: {
    id: string;
    tenantId: string;
    sessionId: string;
    role: AIMessageRole;
    content: string;
    metadata?: Record<string, unknown>;
  }) {
    await execute(
      `INSERT INTO ai_messages (id, tenant_id, session_id, role, content, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [data.id, data.tenantId, data.sessionId, data.role, data.content, data.metadata ? JSON.stringify(data.metadata) : null]
    );
    await execute(`UPDATE ai_sessions SET updated_at = NOW() WHERE id = ?`, [data.sessionId]);
    const rows = await query<MessageRow[]>(
      `SELECT * FROM ai_messages WHERE id = ? LIMIT 1`,
      [data.id]
    );
    return rows[0] ? mapMessage(rows[0]) : null;
  }

  async recordDecision(data: {
    id: string;
    tenantId: string;
    sessionId: string;
    messageId: string;
    intent: string;
    confidence: number;
    selectedTools: string[];
    reasoning: string;
  }) {
    await execute(
      `INSERT INTO ai_decisions (id, tenant_id, session_id, message_id, intent, confidence, selected_tools, reasoning)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.sessionId,
        data.messageId,
        data.intent,
        data.confidence,
        JSON.stringify(data.selectedTools),
        data.reasoning,
      ]
    );
  }

  async recordToolSelections(data: {
    tenantId: string;
    sessionId: string;
    messageId: string;
    tools: string[];
  }) {
    for (const toolName of data.tools) {
      await execute(
        `INSERT INTO ai_tool_calls (id, tenant_id, session_id, message_id, tool_name, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`,
        [randomUUID(), data.tenantId, data.sessionId, data.messageId, toolName]
      );
    }
  }

  async completeToolCall(data: {
    tenantId: string;
    sessionId: string;
    messageId: string;
    toolName: string;
    resultSummary: string;
    argumentsJson?: Record<string, unknown>;
  }) {
    await execute(
      `UPDATE ai_tool_calls
       SET status = 'success', result_summary = ?, arguments_json = ?
       WHERE tenant_id = ? AND session_id = ? AND message_id = ? AND tool_name = ? AND status = 'pending'
       LIMIT 1`,
      [
        data.resultSummary,
        data.argumentsJson ? JSON.stringify(data.argumentsJson) : null,
        data.tenantId,
        data.sessionId,
        data.messageId,
        data.toolName,
      ]
    );
  }

  async failToolCall(data: {
    tenantId: string;
    sessionId: string;
    messageId: string;
    toolName: string;
    error: string;
    argumentsJson?: Record<string, unknown>;
  }) {
    await execute(
      `UPDATE ai_tool_calls
       SET status = 'failed', result_summary = ?, arguments_json = ?
       WHERE tenant_id = ? AND session_id = ? AND message_id = ? AND tool_name = ? AND status = 'pending'
       LIMIT 1`,
      [
        data.error,
        data.argumentsJson ? JSON.stringify(data.argumentsJson) : null,
        data.tenantId,
        data.sessionId,
        data.messageId,
        data.toolName,
      ]
    );
  }
}
