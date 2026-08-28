import { Router } from "express";
import { AIController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new AIController();

export const aiRoutes = Router();
aiRoutes.use(authenticate, tenantScope);

aiRoutes.get("/settings", requirePermission("ai.manage"), controller.getSettings);
aiRoutes.patch("/settings", requirePermission("ai.manage"), controller.updateSettings);

aiRoutes.get("/sessions", requirePermission("ai.sessions.read"), controller.listSessions);
aiRoutes.post("/sessions", requirePermission("ai.sessions.write"), controller.createSession);
aiRoutes.get("/sessions/:id", requirePermission("ai.sessions.read"), controller.getSession);
aiRoutes.post("/sessions/:id/messages", requirePermission("ai.sessions.write"), controller.sendMessage);
