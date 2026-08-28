import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type {
  Workflow,
  WorkflowNode,
  WorkflowExecution,
  WorkflowStatus,
  WorkflowTriggerType,
  WorkflowNodeType,
  WorkflowExecutionStatus,
} from "@ai-business-saas/shared-types";

interface WorkflowRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  trigger_type: WorkflowTriggerType;
  status: WorkflowStatus;
  created_at: Date;
  updated_at: Date;
}

interface NodeRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  workflow_id: string;
  node_type: WorkflowNodeType;
  sort_order: number;
  config: string | Record<string, unknown>;
  created_at: Date;
  updated_at: Date;
}

interface ExecutionRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  workflow_id: string;
  trigger_event: string;
  status: WorkflowExecutionStatus;
  context: string | Record<string, unknown> | null;
  results: string | Record<string, unknown> | null;
  error_message: string | null;
  created_at: Date;
  completed_at: Date | null;
}

function parseJson<T>(value: string | T | null): T | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapWorkflow(row: WorkflowRow): Workflow {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    description: row.description,
    triggerType: row.trigger_type,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapNode(row: NodeRow): WorkflowNode {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    workflowId: row.workflow_id,
    nodeType: row.node_type,
    sortOrder: row.sort_order,
    config: parseJson(row.config) as unknown as WorkflowNode["config"],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapExecution(row: ExecutionRow): WorkflowExecution {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    workflowId: row.workflow_id,
    triggerEvent: row.trigger_event,
    status: row.status,
    context: parseJson(row.context),
    results: parseJson(row.results),
    errorMessage: row.error_message,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export class WorkflowRepository {
  async list(tenantId: string) {
    const rows = await query<WorkflowRow[]>(
      `SELECT * FROM workflows WHERE tenant_id = ? ORDER BY created_at DESC`,
      [tenantId]
    );
    return rows.map(mapWorkflow);
  }

  async findById(tenantId: string, workflowId: string): Promise<Workflow | null> {
    const rows = await query<WorkflowRow[]>(
      `SELECT * FROM workflows WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, workflowId]
    );
    return rows[0] ? mapWorkflow(rows[0]) : null;
  }

  async findActiveByTrigger(tenantId: string, triggerType: WorkflowTriggerType) {
    const rows = await query<WorkflowRow[]>(
      `SELECT * FROM workflows WHERE tenant_id = ? AND trigger_type = ? AND status = 'active'`,
      [tenantId, triggerType]
    );
    return rows.map(mapWorkflow);
  }

  async create(data: {
    id: string;
    tenantId: string;
    name: string;
    description?: string;
    triggerType: WorkflowTriggerType;
    status?: WorkflowStatus;
  }) {
    await execute(
      `INSERT INTO workflows (id, tenant_id, name, description, trigger_type, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [data.id, data.tenantId, data.name, data.description ?? null, data.triggerType, data.status ?? "inactive"]
    );
    return this.findById(data.tenantId, data.id);
  }

  async update(tenantId: string, workflowId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      name: "name",
      description: "description",
      triggerType: "trigger_type",
      status: "status",
    };

    const fields: string[] = [];
    const values: (string | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(data[key] as string | null);
      }
    }

    if (fields.length === 0) return this.findById(tenantId, workflowId);

    values.push(tenantId, workflowId);
    await execute(
      `UPDATE workflows SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ?`,
      values
    );
    return this.findById(tenantId, workflowId);
  }

  async getNodes(tenantId: string, workflowId: string): Promise<WorkflowNode[]> {
    const rows = await query<NodeRow[]>(
      `SELECT * FROM workflow_nodes WHERE tenant_id = ? AND workflow_id = ? ORDER BY sort_order ASC`,
      [tenantId, workflowId]
    );
    return rows.map(mapNode);
  }

  async replaceNodes(
    tenantId: string,
    workflowId: string,
    nodes: Array<{ id: string; nodeType: WorkflowNodeType; sortOrder: number; config: Record<string, unknown> }>
  ) {
    await execute(`DELETE FROM workflow_nodes WHERE tenant_id = ? AND workflow_id = ?`, [tenantId, workflowId]);
    for (const node of nodes) {
      await execute(
        `INSERT INTO workflow_nodes (id, tenant_id, workflow_id, node_type, sort_order, config)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [node.id, tenantId, workflowId, node.nodeType, node.sortOrder, JSON.stringify(node.config)]
      );
    }
  }

  async createExecution(data: {
    id: string;
    tenantId: string;
    workflowId: string;
    triggerEvent: string;
    context?: Record<string, unknown>;
  }) {
    await execute(
      `INSERT INTO workflow_executions (id, tenant_id, workflow_id, trigger_event, context, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [data.id, data.tenantId, data.workflowId, data.triggerEvent, data.context ? JSON.stringify(data.context) : null]
    );
    const rows = await query<ExecutionRow[]>(`SELECT * FROM workflow_executions WHERE id = ?`, [data.id]);
    return rows[0] ? mapExecution(rows[0]) : null;
  }

  async updateExecution(
    executionId: string,
    data: { status: WorkflowExecutionStatus; results?: Record<string, unknown>; errorMessage?: string }
  ) {
    await execute(
      `UPDATE workflow_executions
       SET status = ?, results = ?, error_message = ?, completed_at = NOW()
       WHERE id = ?`,
      [
        data.status,
        data.results ? JSON.stringify(data.results) : null,
        data.errorMessage ?? null,
        executionId,
      ]
    );
  }

  async searchExecutions(tenantId: string, opts: {
    workflowId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?"];
    const params: (string | number)[] = [tenantId];

    if (opts.workflowId) {
      conditions.push("workflow_id = ?");
      params.push(opts.workflowId);
    }
    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM workflow_executions WHERE ${where}`, params),
      query<ExecutionRow[]>(
        `SELECT * FROM workflow_executions WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapExecution), total: Number(countRows[0]?.total ?? 0) };
  }
}
