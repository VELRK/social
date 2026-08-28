import { Router } from "express";
import { CategoryController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new CategoryController();

export const categoryRoutes = Router();
categoryRoutes.use(authenticate, tenantScope);
categoryRoutes.get("/", requirePermission("catalog.read"), controller.list);
categoryRoutes.get("/:id", requirePermission("catalog.read"), controller.get);
categoryRoutes.post("/", requirePermission("catalog.write"), controller.create);
categoryRoutes.patch("/:id", requirePermission("catalog.write"), controller.update);
