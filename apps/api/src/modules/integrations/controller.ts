import type { Response } from "express";
import {
  createIntegrationSchema,
  updateIntegrationSchema,
  updateCommerceSettingsSchema,
} from "@ai-business-saas/validation";
import { IntegrationService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new IntegrationService();

export class IntegrationController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const items = await service.list(getTenantId(req));
    success(res, items);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const item = await service.get(getTenantId(req), String(req.params.id));
    success(res, item);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createIntegrationSchema.parse(req.body);
    const item = await service.create(getTenantId(req), input);
    success(res, item, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateIntegrationSchema.parse(req.body);
    const item = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, item);
  });

  test = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const result = await service.test(getTenantId(req), String(req.params.id));
    success(res, result);
  });

  getCommerceSettings = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const settings = await service.getCommerceSettings(getTenantId(req));
    success(res, settings);
  });

  updateCommerceSettings = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateCommerceSettingsSchema.parse(req.body);
    const settings = await service.updateCommerceSettings(getTenantId(req), input);
    success(res, settings);
  });
}
