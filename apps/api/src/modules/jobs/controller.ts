import type { Response } from "express";
import { jobSearchSchema } from "@ai-business-saas/validation";
import { JobService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new JobService();

export class JobController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = jobSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const job = await service.get(getTenantId(req), String(req.params.id));
    success(res, job);
  });

  retry = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const job = await service.retry(getTenantId(req), String(req.params.id));
    success(res, job);
  });
}
