import { Router } from "express";
import { VariantController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new VariantController();

export const variantRoutes = Router();
variantRoutes.use(authenticate, tenantScope);

variantRoutes.get("/:id/stock", requirePermission("catalog.read"), controller.checkStock);
variantRoutes.post(
  "/:id/inventory/adjust",
  requirePermission("inventory.write"),
  controller.adjustInventory
);
variantRoutes.get("/:id/inventory", requirePermission("inventory.read"), controller.getInventory);
variantRoutes.patch("/:id/inventory", requirePermission("inventory.write"), controller.updateInventory);
variantRoutes.get("/:id", requirePermission("catalog.read"), controller.get);
variantRoutes.patch("/:id", requirePermission("catalog.write"), controller.update);
