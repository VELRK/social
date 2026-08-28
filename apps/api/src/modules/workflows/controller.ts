import type { Response } from "express";
import {
  createWorkflowSchema,
  updateWorkflowSchema,
  workflowExecutionSearchSchema,
} from "@ai-business-saas/validation";
import { WorkflowService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new WorkflowService();

export class WorkflowController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const items = await service.list(getTenantId(req));
    success(res, items);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const workflow = await service.get(getTenantId(req), String(req.params.id));
    success(res, workflow);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createWorkflowSchema.parse(req.body);
    const workflow = await service.create(getTenantId(req), input);
    success(res, workflow, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateWorkflowSchema.parse(req.body);
    const workflow = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, workflow);
  });

  listExecutions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = workflowExecutionSearchSchema.parse(req.query);
    const result = await service.listExecutions(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  test = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const context = (req.body?.context ?? {}) as Record<string, unknown>;
    const result = await service.test(getTenantId(req), String(req.params.id), context);
    success(res, result);
  });
}
