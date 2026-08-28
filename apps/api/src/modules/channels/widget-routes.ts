import { Router } from "express";
import { ChannelWidgetController } from "./controller.js";

const controller = new ChannelWidgetController();

export const channelWidgetRoutes = Router();
channelWidgetRoutes.get("/:widgetKey", controller.getConfig);
channelWidgetRoutes.post("/:widgetKey/messages", controller.sendMessage);
