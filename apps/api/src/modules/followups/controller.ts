import type { Response } from "express";
import {
  createFollowupSchema,
  updateFollowupSchema,
  followupSearchSchema,
} from "@ai-business-saas/validation";
import { FollowupService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new FollowupService();

export class FollowupController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = followupSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const followup = await service.get(getTenantId(req), String(req.params.id));
    success(res, followup);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createFollowupSchema.parse(req.body);
    const followup = await service.create(getTenantId(req), input);
    success(res, followup, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateFollowupSchema.parse(req.body);
    const followup = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, followup);
  });
}
