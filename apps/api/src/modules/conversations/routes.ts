import { Router } from "express";
import { ConversationController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new ConversationController();

export const conversationRoutes = Router();
conversationRoutes.use(authenticate, tenantScope);
conversationRoutes.get("/", requirePermission("conversations.read"), controller.list);
conversationRoutes.get("/:id", requirePermission("conversations.read"), controller.get);
conversationRoutes.post("/", requirePermission("conversations.write"), controller.create);
conversationRoutes.patch("/:id", requirePermission("conversations.write"), controller.update);
conversationRoutes.get("/:id/messages", requirePermission("conversations.read"), controller.getHistory);
conversationRoutes.post("/:id/messages", requirePermission("conversations.write"), controller.addMessage);
