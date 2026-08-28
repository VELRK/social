import { Router } from "express";
import { ChannelWebhookController } from "./controller.js";

const controller = new ChannelWebhookController();

export const channelWebhookRoutes = Router();
channelWebhookRoutes.get("/:channel/:accountId", controller.verify);
channelWebhookRoutes.post("/:channel/:accountId", controller.handle);
