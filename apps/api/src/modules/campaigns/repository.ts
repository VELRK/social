import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { Campaign, CampaignRecipient, MessageTemplate } from "./types.js";

interface TemplateRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  channel: string;
  name: string;
  meta_template_name: string;
  language: string;
  category: MessageTemplate["category"];
  status: MessageTemplate["status"];
  header_text: string | null;
  body_text: string;
  footer_text: string | null;
  variables: string | null;
  is_system: boolean;
  created_at: Date;
  updated_at: Date;
}

interface CampaignRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  channel_account_id: string | null;
  template_id: string;
  name: string;
  status: Campaign["status"];
  audience_type: Campaign["audienceType"];
  scheduled_at: Date | null;
  started_at: Date | null;
  completed_at: Date | null;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  failed_count: number;
  created_at: Date;
  updated_at: Date;
}

interface RecipientRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  campaign_id: string;
  customer_id: string | null;
  phone: string;
  recipient_name: string | null;
  variables: string | null;
  status: CampaignRecipient["status"];
  external_message_id: string | null;
  error_message: string | null;
  sent_at: Date | null;
  delivered_at: Date | null;
  read_at: Date | null;
  created_at: Date;
}

function parseJson<T>(val: string | null): T | null {
  if (!val) return null;
  try {
    return JSON.parse(val) as T;
  } catch {
    return null;
  }
}

function mapTemplate(row: TemplateRow): MessageTemplate {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    channel: row.channel,
    name: row.name,
    metaTemplateName: row.meta_template_name,
    language: row.language,
    category: row.category,
    status: row.status,
    headerText: row.header_text,
    bodyText: row.body_text,
    footerText: row.footer_text,
    variables: parseJson<string[]>(row.variables) ?? [],
    isSystem: Boolean(row.is_system),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCampaign(row: CampaignRow, template?: MessageTemplate): Campaign {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    channelAccountId: row.channel_account_id,
    templateId: row.template_id,
    name: row.name,
    status: row.status,
    audienceType: row.audience_type,
    scheduledAt: row.scheduled_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    totalRecipients: row.total_recipients,
    sentCount: row.sent_count,
    deliveredCount: row.delivered_count,
    readCount: row.read_count,
    failedCount: row.failed_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    template,
  };
}

function mapRecipient(row: RecipientRow): CampaignRecipient {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    campaignId: row.campaign_id,
    customerId: row.customer_id,
    phone: row.phone,
    recipientName: row.recipient_name,
    variables: parseJson<Record<string, string>>(row.variables),
    status: row.status,
    externalMessageId: row.external_message_id,
    errorMessage: row.error_message,
    sentAt: row.sent_at,
    deliveredAt: row.delivered_at,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

export class CampaignRepository {
  async countTemplates(tenantId: string): Promise<number> {
    const rows = await query<RowDataPacket[]>(
      "SELECT COUNT(*) as n FROM message_templates WHERE tenant_id = ?",
      [tenantId]
    );
    return Number(rows[0]?.n ?? 0);
  }

  async listTemplates(tenantId: string): Promise<MessageTemplate[]> {
    const rows = await query<TemplateRow[]>(
      "SELECT * FROM message_templates WHERE tenant_id = ? ORDER BY is_system DESC, name ASC",
      [tenantId]
    );
    return rows.map(mapTemplate);
  }

  async findTemplate(tenantId: string, id: string): Promise<MessageTemplate | null> {
    const rows = await query<TemplateRow[]>(
      "SELECT * FROM message_templates WHERE tenant_id = ? AND id = ? LIMIT 1",
      [tenantId, id]
    );
    return rows[0] ? mapTemplate(rows[0]) : null;
  }

  async createTemplate(tenantId: string, data: {
    id: string;
    name: string;
    metaTemplateName: string;
    language?: string;
    category?: MessageTemplate["category"];
    status?: MessageTemplate["status"];
    headerText?: string | null;
    bodyText: string;
    footerText?: string | null;
    variables?: string[];
    isSystem?: boolean;
  }) {
    await execute(
      `INSERT INTO message_templates
        (id, tenant_id, channel, name, meta_template_name, language, category, status,
         header_text, body_text, footer_text, variables, is_system)
       VALUES (?, ?, 'whatsapp', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.name,
        data.metaTemplateName,
        data.language ?? "en",
        data.category ?? "UTILITY",
        data.status ?? "approved",
        data.headerText ?? null,
        data.bodyText,
        data.footerText ?? null,
        JSON.stringify(data.variables ?? []),
        data.isSystem ?? false,
      ]
    );
    return this.findTemplate(tenantId, data.id);
  }

  async listCampaigns(tenantId: string, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>("SELECT COUNT(*) as total FROM campaigns WHERE tenant_id = ?", [tenantId]),
      query<CampaignRow[]>(
        "SELECT * FROM campaigns WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
        [tenantId, limit, offset]
      ),
    ]);
    const items: Campaign[] = [];
    for (const row of rows) {
      const template = await this.findTemplate(tenantId, row.template_id);
      items.push(mapCampaign(row, template ?? undefined));
    }
    return { items, total: Number(countRows[0]?.total ?? 0) };
  }

  async findCampaign(tenantId: string, id: string): Promise<Campaign | null> {
    const rows = await query<CampaignRow[]>(
      "SELECT * FROM campaigns WHERE tenant_id = ? AND id = ? LIMIT 1",
      [tenantId, id]
    );
    if (!rows[0]) return null;
    const template = await this.findTemplate(tenantId, rows[0].template_id);
    return mapCampaign(rows[0], template ?? undefined);
  }

  async createCampaign(tenantId: string, data: {
    id: string;
    channelAccountId?: string | null;
    templateId: string;
    name: string;
    audienceType: Campaign["audienceType"];
    scheduledAt?: Date | null;
  }) {
    await execute(
      `INSERT INTO campaigns
        (id, tenant_id, channel_account_id, template_id, name, audience_type, scheduled_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.channelAccountId ?? null,
        data.templateId,
        data.name,
        data.audienceType,
        data.scheduledAt ?? null,
        data.scheduledAt ? "scheduled" : "draft",
      ]
    );
    return this.findCampaign(tenantId, data.id);
  }

  async updateCampaignStats(tenantId: string, campaignId: string, stats: {
    status?: Campaign["status"];
    totalRecipients?: number;
    sentCount?: number;
    deliveredCount?: number;
    readCount?: number;
    failedCount?: number;
    startedAt?: Date | null;
    completedAt?: Date | null;
  }) {
    const fields: string[] = [];
    const params: unknown[] = [];
    const map: Record<string, unknown> = {
      status: stats.status,
      total_recipients: stats.totalRecipients,
      sent_count: stats.sentCount,
      delivered_count: stats.deliveredCount,
      read_count: stats.readCount,
      failed_count: stats.failedCount,
      started_at: stats.startedAt,
      completed_at: stats.completedAt,
    };
    for (const [col, val] of Object.entries(map)) {
      if (val !== undefined) {
        fields.push(`${col} = ?`);
        params.push(val);
      }
    }
    if (!fields.length) return;
    params.push(tenantId, campaignId);
    await execute(`UPDATE campaigns SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ?`, params);
  }

  async addRecipient(tenantId: string, data: {
    id: string;
    campaignId: string;
    customerId?: string | null;
    phone: string;
    recipientName?: string | null;
    variables?: Record<string, string>;
  }) {
    await execute(
      `INSERT INTO campaign_recipients
        (id, tenant_id, campaign_id, customer_id, phone, recipient_name, variables)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.campaignId,
        data.customerId ?? null,
        data.phone,
        data.recipientName ?? null,
        data.variables ? JSON.stringify(data.variables) : null,
      ]
    );
  }

  async listRecipients(tenantId: string, campaignId: string): Promise<CampaignRecipient[]> {
    const rows = await query<RecipientRow[]>(
      "SELECT * FROM campaign_recipients WHERE tenant_id = ? AND campaign_id = ? ORDER BY created_at ASC",
      [tenantId, campaignId]
    );
    return rows.map(mapRecipient);
  }

  async listPendingRecipients(tenantId: string, campaignId: string): Promise<CampaignRecipient[]> {
    const rows = await query<RecipientRow[]>(
      "SELECT * FROM campaign_recipients WHERE tenant_id = ? AND campaign_id = ? AND status = 'pending'",
      [tenantId, campaignId]
    );
    return rows.map(mapRecipient);
  }

  async updateRecipient(
    tenantId: string,
    recipientId: string,
    data: Partial<{
      status: CampaignRecipient["status"];
      externalMessageId: string;
      errorMessage: string;
      sentAt: Date;
      deliveredAt: Date;
      readAt: Date;
    }>
  ) {
    const fields: string[] = [];
    const params: unknown[] = [];
    const map: Record<string, unknown> = {
      status: data.status,
      external_message_id: data.externalMessageId,
      error_message: data.errorMessage,
      sent_at: data.sentAt,
      delivered_at: data.deliveredAt,
      read_at: data.readAt,
    };
    for (const [col, val] of Object.entries(map)) {
      if (val !== undefined) {
        fields.push(`${col} = ?`);
        params.push(val);
      }
    }
    if (!fields.length) return;
    params.push(tenantId, recipientId);
    await execute(
      `UPDATE campaign_recipients SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ?`,
      params
    );
  }

  async getAudiencePhones(
    tenantId: string,
    audienceType: Campaign["audienceType"]
  ): Promise<Array<{ customerId: string | null; phone: string; name: string; vars: Record<string, string> }>> {
    if (audienceType === "all_customers") {
      const rows = await query<RowDataPacket[]>(
        `SELECT id, first_name, last_name, phone FROM customers
         WHERE tenant_id = ? AND deleted_at IS NULL AND phone IS NOT NULL AND phone != ''`,
        [tenantId]
      );
      return rows.map((r) => ({
        customerId: r.id as string,
        phone: r.phone as string,
        name: [r.first_name, r.last_name].filter(Boolean).join(" ") || "Customer",
        vars: { first_name: (r.first_name as string) || "Customer" },
      }));
    }
    if (audienceType === "leads") {
      const rows = await query<RowDataPacket[]>(
        `SELECT id, first_name, last_name, phone FROM leads
         WHERE tenant_id = ? AND deleted_at IS NULL AND phone IS NOT NULL AND phone != ''`,
        [tenantId]
      );
      return rows.map((r) => ({
        customerId: null,
        phone: r.phone as string,
        name: [r.first_name, r.last_name].filter(Boolean).join(" ") || "Lead",
        vars: { first_name: (r.first_name as string) || "Lead" },
      }));
    }
    return [];
  }

  async findWhatsAppChannel(tenantId: string) {
    const rows = await query<RowDataPacket[]>(
      `SELECT id, config FROM channel_accounts
       WHERE tenant_id = ? AND channel = 'whatsapp' AND status = 'active'
       ORDER BY created_at ASC LIMIT 1`,
      [tenantId]
    );
    if (!rows[0]) return null;
    let config = rows[0].config;
    if (typeof config === "string") {
      try {
        config = JSON.parse(config);
      } catch {
        config = null;
      }
    }
    return { id: rows[0].id as string, config: config as { whatsapp?: { phoneNumberId?: string; accessToken?: string } } };
  }
}
