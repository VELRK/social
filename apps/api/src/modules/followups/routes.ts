import { Router } from "express";
import { FollowupController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new FollowupController();

export const followupRoutes = Router();
followupRoutes.use(authenticate, tenantScope);
followupRoutes.get("/", requirePermission("followups.read"), controller.list);
followupRoutes.get("/:id", requirePermission("followups.read"), controller.get);
followupRoutes.post("/", requirePermission("followups.write"), controller.create);
followupRoutes.patch("/:id", requirePermission("followups.write"), controller.update);
