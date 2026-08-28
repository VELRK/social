import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { Lead, LeadSource } from "@ai-business-saas/shared-types";

interface LeadRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  customer_id: string | null;
  source_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  status: Lead["status"];
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

interface SourceRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  created_at: Date;
  updated_at: Date;
}

function mapLead(row: LeadRow): Lead {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    customerId: row.customer_id,
    sourceId: row.source_id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSource(row: SourceRow): LeadSource {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    code: row.code,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class LeadRepository {
  async findById(tenantId: string, leadId: string): Promise<Lead | null> {
    const rows = await query<LeadRow[]>(
      `SELECT * FROM leads WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, leadId]
    );
    return rows[0] ? mapLead(rows[0]) : null;
  }

  async search(tenantId: string, opts: { q?: string; status?: string; page: number; limit: number }) {
    const conditions = ["tenant_id = ?", "deleted_at IS NULL"];
    const params: (string | number)[] = [tenantId];

    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }

    if (opts.q) {
      conditions.push(`(first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR phone LIKE ?)`);
      const term = `%${opts.q}%`;
      params.push(term, term, term, term);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM leads WHERE ${where}`, params),
      query<LeadRow[]>(
        `SELECT * FROM leads WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapLead), total: Number(countRows[0]?.total ?? 0) };
  }

  async findOpenByCustomer(tenantId: string, customerId: string): Promise<Lead | null> {
    const rows = await query<LeadRow[]>(
      `SELECT * FROM leads
       WHERE tenant_id = ? AND customer_id = ? AND deleted_at IS NULL
         AND status NOT IN ('converted', 'lost')
       ORDER BY created_at DESC LIMIT 1`,
      [tenantId, customerId]
    );
    return rows[0] ? mapLead(rows[0]) : null;
  }

  async findSourceByCode(tenantId: string, code: string): Promise<LeadSource | null> {
    const rows = await query<SourceRow[]>(
      `SELECT * FROM lead_sources WHERE tenant_id = ? AND code = ? LIMIT 1`,
      [tenantId, code]
    );
    return rows[0] ? mapSource(rows[0]) : null;
  }

  async recordEvent(tenantId: string, data: {
    id: string;
    leadId: string;
    eventType: string;
    sourceChannel?: string;
    externalEventId?: string;
    conversationId?: string;
    payload?: Record<string, unknown>;
  }) {
    try {
      await execute(
        `INSERT INTO lead_events
         (id, tenant_id, lead_id, event_type, source_channel, external_event_id, conversation_id, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.id,
          tenantId,
          data.leadId,
          data.eventType,
          data.sourceChannel ?? null,
          data.externalEventId ?? null,
          data.conversationId ?? null,
          data.payload ? JSON.stringify(data.payload) : null,
        ]
      );
    } catch {
      // lead_events table may not exist until migration 012
    }
  }

  async create(tenantId: string, data: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    sourceId?: string;
    customerId?: string;
    notes?: string;
    status?: Lead["status"];
  }) {
    await execute(
      `INSERT INTO leads (id, tenant_id, customer_id, first_name, last_name, email, phone, source_id, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id, tenantId,
        data.customerId ?? null,
        data.firstName ?? null, data.lastName ?? null,
        data.email ?? null, data.phone ?? null,
        data.sourceId ?? null, data.notes ?? null,
        data.status ?? "new",
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, leadId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      firstName: "first_name", lastName: "last_name",
      email: "email", phone: "phone", status: "status",
      customerId: "customer_id", sourceId: "source_id", notes: "notes",
    };

    const fields: string[] = [];
    const values: (string | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(data[key] as string | null);
      }
    }

    if (fields.length === 0) return this.findById(tenantId, leadId);

    values.push(tenantId, leadId);
    await execute(
      `UPDATE leads SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId, leadId);
  }

  async listSources(tenantId: string): Promise<LeadSource[]> {
    const rows = await query<SourceRow[]>(
      `SELECT * FROM lead_sources WHERE tenant_id = ? ORDER BY name`,
      [tenantId]
    );
    return rows.map(mapSource);
  }

  async createSource(tenantId: string, data: { id: string; name: string; code: string }) {
    await execute(
      `INSERT INTO lead_sources (id, tenant_id, name, code) VALUES (?, ?, ?, ?)`,
      [data.id, tenantId, data.name, data.code]
    );
    const rows = await query<SourceRow[]>(
      `SELECT * FROM lead_sources WHERE id = ? LIMIT 1`, [data.id]
    );
    return rows[0] ? mapSource(rows[0]) : null;
  }
}
