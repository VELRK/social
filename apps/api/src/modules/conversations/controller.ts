import type { Response } from "express";
import {
  createConversationSchema,
  updateConversationSchema,
  conversationSearchSchema,
  createMessageSchema,
} from "@ai-business-saas/validation";
import { ConversationService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new ConversationService();

export class ConversationController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = conversationSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const conversation = await service.get(getTenantId(req), String(req.params.id));
    success(res, conversation);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createConversationSchema.parse(req.body);
    const conversation = await service.create(getTenantId(req), input);
    success(res, conversation, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateConversationSchema.parse(req.body);
    const conversation = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, conversation);
  });

  addMessage = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createMessageSchema.parse(req.body);
    const message = await service.addMessage(
      getTenantId(req),
      String(req.params.id),
      input,
      req.auth!.user.id
    );
    success(res, message, 201);
  });

  getHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const messages = await service.getHistory(getTenantId(req), String(req.params.id));
    success(res, messages);
  });
}
