import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { Followup } from "@ai-business-saas/shared-types";

interface FollowupRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  customer_id: string | null;
  lead_id: string | null;
  conversation_id: string | null;
  type: string;
  notes: string | null;
  scheduled_at: Date;
  status: Followup["status"];
  assigned_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

function mapFollowup(row: FollowupRow): Followup {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    customerId: row.customer_id,
    leadId: row.lead_id,
    conversationId: row.conversation_id,
    type: row.type,
    notes: row.notes,
    scheduledAt: row.scheduled_at,
    status: row.status,
    assignedUserId: row.assigned_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class FollowupRepository {
  async findById(tenantId: string, followupId: string): Promise<Followup | null> {
    const rows = await query<FollowupRow[]>(
      `SELECT * FROM followups WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, followupId]
    );
    return rows[0] ? mapFollowup(rows[0]) : null;
  }

  async search(tenantId: string, opts: { status?: string; page: number; limit: number }) {
    const conditions = ["tenant_id = ?"];
    const params: (string | number)[] = [tenantId];

    if (opts.status) { conditions.push("status = ?"); params.push(opts.status); }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM followups WHERE ${where}`, params),
      query<FollowupRow[]>(
        `SELECT * FROM followups WHERE ${where} ORDER BY scheduled_at ASC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapFollowup), total: Number(countRows[0]?.total ?? 0) };
  }

  async create(tenantId: string, data: {
    id: string;
    customerId?: string;
    leadId?: string;
    conversationId?: string;
    type?: string;
    notes?: string;
    scheduledAt: Date;
    assignedUserId?: string;
  }) {
    await execute(
      `INSERT INTO followups
        (id, tenant_id, customer_id, lead_id, conversation_id, type, notes, scheduled_at, assigned_user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id, tenantId,
        data.customerId ?? null, data.leadId ?? null, data.conversationId ?? null,
        data.type ?? "general", data.notes ?? null,
        data.scheduledAt, data.assignedUserId ?? null,
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, followupId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      status: "status", notes: "notes",
      scheduledAt: "scheduled_at", assignedUserId: "assigned_user_id",
    };

    const fields: string[] = [];
    const values: (string | Date | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(data[key] as string | Date | null);
      }
    }

    if (fields.length === 0) return this.findById(tenantId, followupId);

    values.push(tenantId, followupId);
    await execute(
      `UPDATE followups SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ?`,
      values
    );
    return this.findById(tenantId, followupId);
  }
}
