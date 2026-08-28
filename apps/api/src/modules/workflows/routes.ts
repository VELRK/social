import { Router } from "express";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";
import { WorkflowController } from "./controller.js";

const controller = new WorkflowController();

export const workflowRoutes = Router();
workflowRoutes.use(authenticate, tenantScope);

workflowRoutes.get("/", requirePermission("automation.read"), controller.list);
workflowRoutes.get("/executions", requirePermission("automation.read"), controller.listExecutions);
workflowRoutes.get("/:id", requirePermission("automation.read"), controller.get);
workflowRoutes.post("/", requirePermission("automation.write"), controller.create);
workflowRoutes.patch("/:id", requirePermission("automation.write"), controller.update);
workflowRoutes.post("/:id/test", requirePermission("automation.write"), controller.test);
