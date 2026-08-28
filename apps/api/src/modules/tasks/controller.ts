import type { Response } from "express";
import { createTaskSchema, updateTaskSchema, taskSearchSchema } from "@ai-business-saas/validation";
import { TaskService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new TaskService();

export class TaskController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = taskSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const task = await service.get(getTenantId(req), String(req.params.id));
    success(res, task);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createTaskSchema.parse(req.body);
    const task = await service.create(getTenantId(req), input);
    success(res, task, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateTaskSchema.parse(req.body);
    const task = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, task);
  });
}
