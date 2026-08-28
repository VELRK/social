import { Router } from "express";
import { TaskController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new TaskController();

export const taskRoutes = Router();
taskRoutes.use(authenticate, tenantScope);
taskRoutes.get("/", requirePermission("tasks.read"), controller.list);
taskRoutes.get("/:id", requirePermission("tasks.read"), controller.get);
taskRoutes.post("/", requirePermission("tasks.write"), controller.create);
taskRoutes.patch("/:id", requirePermission("tasks.write"), controller.update);
