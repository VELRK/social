import { Router } from "express";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";
import { McpController } from "./controller.js";

export const mcpRoutes = Router();
const controller = new McpController();

mcpRoutes.use(authenticate, tenantScope);
mcpRoutes.get("/tools", requirePermission("ai.sessions.read"), controller.listTools);
mcpRoutes.post("/invoke", requirePermission("ai.sessions.write"), controller.invokeTool);
