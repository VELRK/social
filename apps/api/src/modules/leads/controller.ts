import type { Response } from "express";
import {
  createLeadSchema,
  updateLeadSchema,
  leadSearchSchema,
  createLeadSourceSchema,
} from "@ai-business-saas/validation";
import { LeadService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new LeadService();

export class LeadController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = leadSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const lead = await service.get(getTenantId(req), String(req.params.id));
    success(res, lead);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createLeadSchema.parse(req.body);
    const lead = await service.create(getTenantId(req), input);
    success(res, lead, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateLeadSchema.parse(req.body);
    const lead = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, lead);
  });

  listSources = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const sources = await service.listSources(getTenantId(req));
    success(res, sources);
  });

  createSource = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createLeadSourceSchema.parse(req.body);
    const source = await service.createSource(getTenantId(req), input);
    success(res, source, 201);
  });
}
