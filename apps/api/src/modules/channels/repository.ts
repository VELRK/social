import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type {
  ChannelAccount,
  ChannelAccountConfig,
  ChannelAccountStatus,
  ChannelType,
  ChannelWebhookEvent,
  ChannelWebhookEventStatus,
} from "@ai-business-saas/shared-types";

interface AccountRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  channel: ChannelType;
  name: string;
  status: ChannelAccountStatus;
  external_account_id: string | null;
  widget_key: string | null;
  webhook_secret: string | null;
  config: string | ChannelAccountConfig | null;
  created_at: Date;
  updated_at: Date;
}

interface WebhookEventRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  channel_account_id: string;
  external_event_id: string;
  event_type: string;
  status: ChannelWebhookEventStatus;
  error_message: string | null;
  created_at: Date;
  processed_at: Date | null;
}

function parseJson<T>(value: string | T | null): T | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapAccount(row: AccountRow): ChannelAccount {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    channel: row.channel,
    name: row.name,
    status: row.status,
    externalAccountId: row.external_account_id,
    widgetKey: row.widget_key,
    config: parseJson<ChannelAccountConfig>(row.config),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapWebhookEvent(row: WebhookEventRow): ChannelWebhookEvent {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    channelAccountId: row.channel_account_id,
    externalEventId: row.external_event_id,
    eventType: row.event_type,
    status: row.status,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    processedAt: row.processed_at,
  };
}

export class ChannelRepository {
  async list(tenantId: string) {
    const rows = await query<AccountRow[]>(
      `SELECT id, tenant_id, channel, name, status, external_account_id, widget_key, config, created_at, updated_at
       FROM channel_accounts WHERE tenant_id = ? ORDER BY created_at DESC`,
      [tenantId]
    );
    return rows.map(mapAccount);
  }

  async findById(tenantId: string, accountId: string): Promise<ChannelAccount | null> {
    const rows = await query<AccountRow[]>(
      `SELECT id, tenant_id, channel, name, status, external_account_id, widget_key, config, created_at, updated_at
       FROM channel_accounts WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, accountId]
    );
    return rows[0] ? mapAccount(rows[0]) : null;
  }

  async findByWidgetKey(widgetKey: string): Promise<(ChannelAccount & { webhookSecret: string | null }) | null> {
    const rows = await query<AccountRow[]>(
      `SELECT * FROM channel_accounts WHERE widget_key = ? AND status = 'active' LIMIT 1`,
      [widgetKey]
    );
    if (!rows[0]) return null;
    return { ...mapAccount(rows[0]), webhookSecret: rows[0].webhook_secret };
  }

  async findActiveByChannel(tenantId: string, channel: ChannelType): Promise<(ChannelAccount & { webhookSecret: string | null }) | null> {
    const rows = await query<AccountRow[]>(
      `SELECT * FROM channel_accounts
       WHERE tenant_id = ? AND channel = ? AND status = 'active'
       ORDER BY created_at ASC LIMIT 1`,
      [tenantId, channel]
    );
    if (!rows[0]) return null;
    return { ...mapAccount(rows[0]), webhookSecret: rows[0].webhook_secret };
  }

  async create(data: {
    id: string;
    tenantId: string;
    channel: ChannelType;
    name: string;
    externalAccountId?: string;
    widgetKey?: string;
    webhookSecret?: string;
    config?: ChannelAccountConfig;
    status?: ChannelAccountStatus;
  }) {
    await execute(
      `INSERT INTO channel_accounts
        (id, tenant_id, channel, name, status, external_account_id, widget_key, webhook_secret, config)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.channel,
        data.name,
        data.status ?? "pending",
        data.externalAccountId ?? null,
        data.widgetKey ?? null,
        data.webhookSecret ?? null,
        data.config ? JSON.stringify(data.config) : null,
      ]
    );
    return this.findById(data.tenantId, data.id);
  }

  async update(tenantId: string, accountId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      name: "name",
      status: "status",
      externalAccountId: "external_account_id",
      config: "config",
    };

    const fields: string[] = [];
    const values: (string | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        if (key === "config") {
          values.push(data[key] ? JSON.stringify(data[key]) : null);
        } else {
          values.push(data[key] as string | null);
        }
      }
    }

    if (fields.length === 0) return this.findById(tenantId, accountId);

    values.push(tenantId, accountId);
    await execute(
      `UPDATE channel_accounts SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ?`,
      values
    );
    return this.findById(tenantId, accountId);
  }

  async recordWebhookEvent(data: {
    id: string;
    tenantId: string;
    channelAccountId: string;
    externalEventId: string;
    eventType: string;
    status: ChannelWebhookEventStatus;
    errorMessage?: string;
  }) {
    await execute(
      `INSERT INTO channel_webhook_events
        (id, tenant_id, channel_account_id, external_event_id, event_type, status, error_message, processed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.channelAccountId,
        data.externalEventId,
        data.eventType,
        data.status,
        data.errorMessage ?? null,
        data.status === "processed" || data.status === "ignored" ? new Date() : null,
      ]
    );
  }

  async findByIdGlobal(accountId: string) {
    const rows = await query<AccountRow[]>(
      `SELECT * FROM channel_accounts WHERE id = ? LIMIT 1`,
      [accountId]
    );
    if (!rows[0]) return null;
    return { ...mapAccount(rows[0]), webhookSecret: rows[0].webhook_secret };
  }

  async findWebhookEvent(
    tenantId: string,
    channelAccountId: string,
    externalEventId: string
  ): Promise<ChannelWebhookEvent | null> {
    const rows = await query<WebhookEventRow[]>(
      `SELECT * FROM channel_webhook_events
       WHERE tenant_id = ? AND channel_account_id = ? AND external_event_id = ? LIMIT 1`,
      [tenantId, channelAccountId, externalEventId]
    );
    return rows[0] ? mapWebhookEvent(rows[0]) : null;
  }
}
