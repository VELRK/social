import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { Conversation, Message, ChannelType } from "@ai-business-saas/shared-types";

interface ConversationRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  customer_id: string | null;
  lead_id: string | null;
  channel: ChannelType;
  external_conversation_id: string | null;
  status: Conversation["status"];
  assigned_user_id: string | null;
  last_message_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface MessageRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  conversation_id: string;
  sender_type: Message["senderType"];
  sender_id: string | null;
  direction: Message["direction"];
  content: string;
  channel_message_id: string | null;
  created_at: Date;
}

function mapConversation(row: ConversationRow): Conversation {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    customerId: row.customer_id,
    leadId: row.lead_id,
    channel: row.channel,
    externalConversationId: row.external_conversation_id,
    status: row.status,
    assignedUserId: row.assigned_user_id,
    lastMessageAt: row.last_message_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessage(row: MessageRow): Message {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    conversationId: row.conversation_id,
    senderType: row.sender_type,
    senderId: row.sender_id,
    direction: row.direction,
    content: row.content,
    channelMessageId: row.channel_message_id,
    createdAt: row.created_at,
  };
}

export class ConversationRepository {
  async findById(tenantId: string, conversationId: string): Promise<Conversation | null> {
    const rows = await query<ConversationRow[]>(
      `SELECT * FROM conversations WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, conversationId]
    );
    return rows[0] ? mapConversation(rows[0]) : null;
  }

  async findByExternal(
    tenantId: string,
    channel: ChannelType,
    externalConversationId: string
  ): Promise<Conversation | null> {
    const rows = await query<ConversationRow[]>(
      `SELECT * FROM conversations
       WHERE tenant_id = ? AND channel = ? AND external_conversation_id = ?
       ORDER BY created_at DESC LIMIT 1`,
      [tenantId, channel, externalConversationId]
    );
    return rows[0] ? mapConversation(rows[0]) : null;
  }

  async search(tenantId: string, opts: {
    status?: string;
    channel?: string;
    customerId?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?"];
    const params: (string | number)[] = [tenantId];

    if (opts.status) { conditions.push("status = ?"); params.push(opts.status); }
    if (opts.channel) { conditions.push("channel = ?"); params.push(opts.channel); }
    if (opts.customerId) { conditions.push("customer_id = ?"); params.push(opts.customerId); }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM conversations WHERE ${where}`, params),
      query<ConversationRow[]>(
        `SELECT * FROM conversations WHERE ${where}
         ORDER BY COALESCE(last_message_at, created_at) DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapConversation), total: Number(countRows[0]?.total ?? 0) };
  }

  async create(tenantId: string, data: {
    id: string;
    customerId?: string;
    leadId?: string;
    channel: ChannelType;
    externalConversationId?: string;
    assignedUserId?: string;
  }) {
    await execute(
      `INSERT INTO conversations
        (id, tenant_id, customer_id, lead_id, channel, external_conversation_id, assigned_user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id, tenantId,
        data.customerId ?? null, data.leadId ?? null,
        data.channel, data.externalConversationId ?? null,
        data.assignedUserId ?? null,
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, conversationId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      status: "status",
      assignedUserId: "assigned_user_id",
      customerId: "customer_id",
      leadId: "lead_id",
    };

    const fields: string[] = [];
    const values: (string | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(data[key] as string | null);
      }
    }

    if (fields.length === 0) return this.findById(tenantId, conversationId);

    values.push(tenantId, conversationId);
    await execute(
      `UPDATE conversations SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ?`,
      values
    );
    return this.findById(tenantId, conversationId);
  }

  async addMessage(tenantId: string, data: {
    id: string;
    conversationId: string;
    senderType: Message["senderType"];
    senderId?: string;
    direction: Message["direction"];
    content: string;
    channelMessageId?: string;
  }) {
    await execute(
      `INSERT INTO messages
        (id, tenant_id, conversation_id, sender_type, sender_id, direction, content, channel_message_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id, tenantId, data.conversationId,
        data.senderType, data.senderId ?? null,
        data.direction, data.content, data.channelMessageId ?? null,
      ]
    );

    await execute(
      `UPDATE conversations SET last_message_at = NOW() WHERE tenant_id = ? AND id = ?`,
      [tenantId, data.conversationId]
    );

    const rows = await query<MessageRow[]>(
      `SELECT * FROM messages WHERE id = ? LIMIT 1`, [data.id]
    );
    return rows[0] ? mapMessage(rows[0]) : null;
  }

  async getMessages(tenantId: string, conversationId: string, limit = 50): Promise<Message[]> {
    const rows = await query<MessageRow[]>(
      `SELECT * FROM messages
       WHERE tenant_id = ? AND conversation_id = ?
       ORDER BY created_at ASC LIMIT ?`,
      [tenantId, conversationId, limit]
    );
    return rows.map(mapMessage);
  }

  async findMessageByChannelId(tenantId: string, channelMessageId: string): Promise<Message | null> {
    const rows = await query<MessageRow[]>(
      `SELECT * FROM messages WHERE tenant_id = ? AND channel_message_id = ? LIMIT 1`,
      [tenantId, channelMessageId]
    );
    return rows[0] ? mapMessage(rows[0]) : null;
  }
}
