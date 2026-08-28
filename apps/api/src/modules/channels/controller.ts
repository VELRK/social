import type { Request, Response } from "express";
import {
  createChannelAccountSchema,
  updateChannelAccountSchema,
  widgetMessageSchema,
} from "@ai-business-saas/validation";
import { ChannelService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";
import type { ChannelType } from "@ai-business-saas/shared-types";

const service = new ChannelService();

export class ChannelController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const items = await service.list(getTenantId(req));
    success(res, items);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const account = await service.get(getTenantId(req), String(req.params.id));
    success(res, account);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createChannelAccountSchema.parse(req.body);
    const account = await service.create(getTenantId(req), input);
    success(res, account, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateChannelAccountSchema.parse(req.body);
    const account = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, account);
  });

  metaEnvStatus = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
    success(res, service.getMetaEnvStatus());
  });

  connectFromEnv = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const result = await service.connectFromEnv(getTenantId(req));
    success(res, result, 201);
  });
}

export class ChannelWebhookController {
  verify = asyncHandler(async (req: Request, res: Response) => {
    const channel = String(req.params.channel) as ChannelType;
    const accountId = String(req.params.accountId);
    const mode = req.query["hub.mode"] as string | undefined;
    const token = req.query["hub.verify_token"] as string | undefined;
    const challenge = req.query["hub.challenge"] as string | undefined;

    const result = await service.verifyWebhookSubscription(channel, accountId, mode, token, challenge);
    if (result) {
      res.status(200).send(result);
      return;
    }
    res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Verification failed" } });
  });

  handle = asyncHandler(async (req: Request, res: Response) => {
    const channel = String(req.params.channel) as ChannelType;
    const accountId = String(req.params.accountId);
    const signature =
      (req.headers["x-hub-signature-256"] as string) ??
      (req.headers["x-mock-signature"] as string) ??
      (req.headers["x-webhook-signature"] as string) ??
      "";
    const rawBody =
      (req as Request & { rawBody?: string }).rawBody ??
      (typeof req.body === "string" ? req.body : JSON.stringify(req.body));

    const result = await service.handleWebhook(channel, accountId, rawBody, signature, req.body);
    success(res, result);
  });
}

export class ChannelWidgetController {
  getConfig = asyncHandler(async (req: Request, res: Response) => {
    const config = await service.getWidgetConfig(String(req.params.widgetKey));
    success(res, config);
  });

  sendMessage = asyncHandler(async (req: Request, res: Response) => {
    const input = widgetMessageSchema.parse(req.body);
    const result = await service.handleWidgetMessage(String(req.params.widgetKey), input);
    success(res, result);
  });
}
