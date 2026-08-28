import { randomUUID } from "node:crypto";
import type { CreateWorkflowInput, UpdateWorkflowInput } from "@ai-business-saas/validation";
import type { WorkflowDetail, WorkflowTriggerContext, WorkflowTriggerType } from "@ai-business-saas/shared-types";
import { WorkflowRepository } from "./repository.js";
import { workflowEngine } from "./engine.js";
import { AppError } from "../../shared/utils.js";

const repo = new WorkflowRepository();

export class WorkflowService {
  async list(tenantId: string) {
    const workflows = await repo.list(tenantId);
    const withCounts = await Promise.all(
      workflows.map(async (w) => {
        const nodes = await repo.getNodes(tenantId, w.id);
        return { ...w, nodeCount: nodes.length };
      })
    );
    return withCounts;
  }

  async get(tenantId: string, workflowId: string): Promise<WorkflowDetail> {
    const workflow = await repo.findById(tenantId, workflowId);
    if (!workflow) throw new AppError("NOT_FOUND", "Workflow not found", 404);
    const nodes = await repo.getNodes(tenantId, workflowId);
    return { ...workflow, nodes };
  }

  async create(tenantId: string, input: CreateWorkflowInput) {
    const id = randomUUID();
    const workflow = await repo.create({
      id,
      tenantId,
      name: input.name,
      description: input.description,
      triggerType: input.triggerType,
      status: input.status ?? "inactive",
    });
    if (!workflow) throw new AppError("CREATE_FAILED", "Failed to create workflow", 500);

    if (input.nodes?.length) {
      await repo.replaceNodes(
        tenantId,
        id,
        input.nodes.map((n, i) => ({
          id: randomUUID(),
          nodeType: n.nodeType,
          sortOrder: n.sortOrder ?? i,
          config: n.config as Record<string, unknown>,
        }))
      );
    }

    return this.get(tenantId, id);
  }

  async update(tenantId: string, workflowId: string, input: UpdateWorkflowInput) {
    const existing = await repo.findById(tenantId, workflowId);
    if (!existing) throw new AppError("NOT_FOUND", "Workflow not found", 404);

    await repo.update(tenantId, workflowId, input);

    if (input.nodes) {
      await repo.replaceNodes(
        tenantId,
        workflowId,
        input.nodes.map((n, i) => ({
          id: randomUUID(),
          nodeType: n.nodeType,
          sortOrder: n.sortOrder ?? i,
          config: n.config as Record<string, unknown>,
        }))
      );
    }

    return this.get(tenantId, workflowId);
  }

  async listExecutions(tenantId: string, opts: {
    workflowId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await repo.searchExecutions(tenantId, opts);
    return {
      items,
      meta: { page: opts.page, limit: opts.limit, total, totalPages: Math.ceil(total / opts.limit) },
    };
  }

  async test(tenantId: string, workflowId: string, context: WorkflowTriggerContext = {}) {
    const workflow = await repo.findById(tenantId, workflowId);
    if (!workflow) throw new AppError("NOT_FOUND", "Workflow not found", 404);
    return workflowEngine.runWorkflow(tenantId, workflowId, workflow.triggerType, context);
  }

  async dispatch(tenantId: string, triggerType: WorkflowTriggerType, context: WorkflowTriggerContext) {
    return workflowEngine.dispatch(tenantId, triggerType, context);
  }
}

export const workflowService = new WorkflowService();
