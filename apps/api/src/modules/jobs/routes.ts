import { Router } from "express";
import { JobController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new JobController();

export const jobRoutes = Router();
jobRoutes.use(authenticate, tenantScope);
jobRoutes.get("/", requirePermission("jobs.read"), controller.list);
jobRoutes.get("/:id", requirePermission("jobs.read"), controller.get);
jobRoutes.post("/:id/retry", requirePermission("jobs.write"), controller.retry);
