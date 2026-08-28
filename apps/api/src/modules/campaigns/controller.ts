import type { Response } from "express";
import { CampaignService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";
import {
  createMessageTemplateSchema,
  createCampaignSchema,
  paginationSchema,
} from "@ai-business-saas/validation";

const service = new CampaignService();

export class CampaignController {
  listTemplates = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const items = await service.listTemplates(getTenantId(req));
    success(res, items);
  });

  createTemplate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createMessageTemplateSchema.parse(req.body);
    const template = await service.createTemplate(getTenantId(req), input);
    success(res, template, 201);
  });

  seedBasicTemplates = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const items = await service.ensureBasicTemplates(getTenantId(req));
    success(res, items);
  });

  listCampaigns = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { page, limit } = paginationSchema.parse(req.query);
    const result = await service.listCampaigns(getTenantId(req), page, limit);
    success(res, result.items, 200, {
      page,
      limit,
      total: result.total,
      totalPages: Math.ceil(result.total / limit),
    });
  });

  getCampaign = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const campaign = await service.getCampaign(getTenantId(req), String(req.params.id));
    success(res, campaign);
  });

  createCampaign = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createCampaignSchema.parse(req.body);
    const campaign = await service.createCampaign(getTenantId(req), input);
    success(res, campaign, 201);
  });

  sendCampaign = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const campaign = await service.sendCampaign(getTenantId(req), String(req.params.id));
    success(res, campaign);
  });
}
