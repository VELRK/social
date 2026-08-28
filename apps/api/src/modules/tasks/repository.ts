import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { Task } from "@ai-business-saas/shared-types";

interface TaskRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  title: string;
  description: string | null;
  status: Task["status"];
  priority: Task["priority"];
  assigned_user_id: string | null;
  customer_id: string | null;
  lead_id: string | null;
  conversation_id: string | null;
  due_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assignedUserId: row.assigned_user_id,
    customerId: row.customer_id,
    leadId: row.lead_id,
    conversationId: row.conversation_id,
    dueAt: row.due_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class TaskRepository {
  async findById(tenantId: string, taskId: string): Promise<Task | null> {
    const rows = await query<TaskRow[]>(
      `SELECT * FROM tasks WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, taskId]
    );
    return rows[0] ? mapTask(rows[0]) : null;
  }

  async search(tenantId: string, opts: { status?: string; assignedUserId?: string; page: number; limit: number }) {
    const conditions = ["tenant_id = ?", "deleted_at IS NULL"];
    const params: (string | number)[] = [tenantId];

    if (opts.status) { conditions.push("status = ?"); params.push(opts.status); }
    if (opts.assignedUserId) { conditions.push("assigned_user_id = ?"); params.push(opts.assignedUserId); }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM tasks WHERE ${where}`, params),
      query<TaskRow[]>(
        `SELECT * FROM tasks WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapTask), total: Number(countRows[0]?.total ?? 0) };
  }

  async create(tenantId: string, data: {
    id: string;
    title: string;
    description?: string;
    priority?: Task["priority"];
    assignedUserId?: string;
    customerId?: string;
    leadId?: string;
    conversationId?: string;
    dueAt?: Date;
  }) {
    await execute(
      `INSERT INTO tasks
        (id, tenant_id, title, description, priority, assigned_user_id, customer_id, lead_id, conversation_id, due_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id, tenantId, data.title, data.description ?? null,
        data.priority ?? "medium", data.assignedUserId ?? null,
        data.customerId ?? null, data.leadId ?? null,
        data.conversationId ?? null, data.dueAt ?? null,
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, taskId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      title: "title", description: "description", status: "status",
      priority: "priority", assignedUserId: "assigned_user_id", dueAt: "due_at",
    };

    const fields: string[] = [];
    const values: (string | Date | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(data[key] as string | Date | null);
      }
    }

    if (fields.length === 0) return this.findById(tenantId, taskId);

    values.push(tenantId, taskId);
    await execute(
      `UPDATE tasks SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId, taskId);
  }
}
