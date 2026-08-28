import { randomUUID } from "node:crypto";
import type {
  WorkflowTriggerType,
  WorkflowTriggerContext,
  WorkflowConditionConfig,
  WorkflowActionConfig,
  WorkflowNode,
} from "@ai-business-saas/shared-types";
import { WorkflowRepository } from "./repository.js";
import { FollowupService } from "../followups/service.js";
import { TaskService } from "../tasks/service.js";
import { ConversationService } from "../conversations/service.js";
import { createLogger } from "@ai-business-saas/logger";

const log = createLogger({ module: "workflow-engine" });
const repo = new WorkflowRepository();
const followups = new FollowupService();
const tasks = new TaskService();
const conversations = new ConversationService();

function getContextValue(ctx: WorkflowTriggerContext, field: string): string {
  const parts = field.split(".");
  let current: unknown = ctx;
  for (const part of parts) {
    if (current == null || typeof current !== "object") return "";
    current = (current as Record<string, unknown>)[part];
  }
  return current == null ? "" : String(current);
}

function evaluateCondition(config: WorkflowConditionConfig, ctx: WorkflowTriggerContext): boolean {
  const actual = getContextValue(ctx, config.field);
  const expected = config.value;

  switch (config.operator) {
    case "equals":
      return actual.toLowerCase() === expected.toLowerCase();
    case "not_equals":
      return actual.toLowerCase() !== expected.toLowerCase();
    case "contains":
      return actual.toLowerCase().includes(expected.toLowerCase());
    default:
      return false;
  }
}

export class WorkflowEngine {
  async dispatch(tenantId: string, triggerType: WorkflowTriggerType, context: WorkflowTriggerContext) {
    const workflows = await repo.findActiveByTrigger(tenantId, triggerType);
    if (workflows.length === 0) return [];

    const results = [];
    for (const workflow of workflows) {
      try {
        const result = await this.runWorkflow(tenantId, workflow.id, triggerType, context);
        results.push(result);
      } catch (err) {
        log.error("Workflow execution failed", {
          workflowId: workflow.id,
          triggerType,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    return results;
  }

  async runWorkflow(
    tenantId: string,
    workflowId: string,
    triggerType: WorkflowTriggerType,
    context: WorkflowTriggerContext
  ) {
    const executionId = randomUUID();
    const execution = await repo.createExecution({
      id: executionId,
      tenantId,
      workflowId,
      triggerEvent: triggerType,
      context,
    });

    const nodes = await repo.getNodes(tenantId, workflowId);
    const actionResults: Record<string, unknown>[] = [];

    try {
      for (const node of nodes) {
        if (node.nodeType === "condition") {
          const passed = evaluateCondition(node.config as WorkflowConditionConfig, context);
          if (!passed) {
            await repo.updateExecution(executionId, {
              status: "skipped",
              results: { reason: "Condition not met", nodeId: node.id },
            });
            return { executionId, status: "skipped" as const };
          }
        } else {
          const result = await this.executeAction(tenantId, node, context);
          actionResults.push({ nodeId: node.id, ...result });
        }
      }

      await repo.updateExecution(executionId, {
        status: "completed",
        results: { actions: actionResults },
      });

      return { executionId, status: "completed" as const, actions: actionResults };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await repo.updateExecution(executionId, {
        status: "failed",
        errorMessage: message,
      });
      throw err;
    }
  }

  private async executeAction(
    tenantId: string,
    node: WorkflowNode,
    context: WorkflowTriggerContext
  ): Promise<Record<string, unknown>> {
    const config = node.config as WorkflowActionConfig;
    const delayMs =
      (config.delayHours ?? 0) * 3600000 + (config.delayMinutes ?? 0) * 60000;
    const scheduledAt = new Date(Date.now() + delayMs).toISOString();

    switch (config.action) {
      case "create_followup": {
        const followup = await followups.create(tenantId, {
          customerId: context.customerId as string | undefined,
          conversationId: context.conversationId as string | undefined,
          leadId: context.leadId as string | undefined,
          notes: config.notes ?? "Automated follow-up",
          scheduledAt,
        });
        return { action: config.action, followupId: followup.id };
      }

      case "create_task": {
        const task = await tasks.create(tenantId, {
          title: config.title ?? "Automated task",
          description: config.notes,
          priority: config.priority ?? "medium",
          customerId: context.customerId as string | undefined,
          conversationId: context.conversationId as string | undefined,
          leadId: context.leadId as string | undefined,
        });
        return { action: config.action, taskId: task.id };
      }

      case "handoff": {
        if (!context.conversationId) {
          return { action: config.action, skipped: true, reason: "No conversationId in context" };
        }
        const conversation = await conversations.update(tenantId, String(context.conversationId), {
          status: "handoff",
        });
        if (config.notes && context.conversationId) {
          await conversations.addMessage(tenantId, String(context.conversationId), {
            content: `[System] ${config.notes}`,
            senderType: "system",
            direction: "outbound",
          });
        }
        return { action: config.action, conversationId: conversation.id, status: conversation.status };
      }

      case "schedule_message":
        return {
          action: config.action,
          scheduledAt,
          text: config.text ?? "",
          note: "Message scheduling stub — delivery in a future phase",
        };

      default:
        return { action: config.action, skipped: true };
    }
  }
}

export const workflowEngine = new WorkflowEngine();
