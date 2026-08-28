import { Router } from "express";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";
import { IntegrationController } from "./controller.js";

const controller = new IntegrationController();

export const integrationRoutes = Router();
integrationRoutes.use(authenticate, tenantScope);

integrationRoutes.get("/commerce/settings", requirePermission("integrations.read"), controller.getCommerceSettings);
integrationRoutes.patch("/commerce/settings", requirePermission("integrations.write"), controller.updateCommerceSettings);
integrationRoutes.get("/", requirePermission("integrations.read"), controller.list);
integrationRoutes.get("/:id", requirePermission("integrations.read"), controller.get);
integrationRoutes.post("/", requirePermission("integrations.write"), controller.create);
integrationRoutes.patch("/:id", requirePermission("integrations.write"), controller.update);
integrationRoutes.post("/:id/test", requirePermission("integrations.write"), controller.test);
