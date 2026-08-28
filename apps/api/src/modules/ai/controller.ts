import type { Response } from "express";
import {
  updateAISettingsSchema,
  createAISessionSchema,
  sendAIMessageSchema,
  aiSessionSearchSchema,
} from "@ai-business-saas/validation";
import { AIService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new AIService();

export class AIController {
  getSettings = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const settings = await service.getSettings(getTenantId(req));
    success(res, settings);
  });

  updateSettings = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateAISettingsSchema.parse(req.body);
    const settings = await service.updateSettings(getTenantId(req), input);
    success(res, settings);
  });

  listSessions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = aiSessionSearchSchema.parse(req.query);
    const result = await service.listSessions(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  createSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createAISessionSchema.parse(req.body);
    const session = await service.createSession(getTenantId(req), input);
    success(res, session, 201);
  });

  getSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const session = await service.getSession(getTenantId(req), String(req.params.id));
    success(res, session);
  });

  sendMessage = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = sendAIMessageSchema.parse(req.body);
    const result = await service.sendMessage(getTenantId(req), String(req.params.id), input);
    success(res, result);
  });
}
