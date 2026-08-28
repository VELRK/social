import { Router } from "express";
import { ProductController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new ProductController();

export const productRoutes = Router();
productRoutes.use(authenticate, tenantScope);
productRoutes.get("/", requirePermission("catalog.read"), controller.list);
productRoutes.post("/", requirePermission("catalog.write"), controller.create);

// Nested catalog routes (must be registered before /:id)
productRoutes.get("/:id/attributes", requirePermission("catalog.read"), controller.listAttributes);
productRoutes.post("/:id/attributes", requirePermission("catalog.write"), controller.createAttribute);
productRoutes.get("/:id/variants", requirePermission("catalog.read"), controller.listVariants);
productRoutes.post("/:id/variants", requirePermission("catalog.write"), controller.createVariant);

productRoutes.get("/:id", requirePermission("catalog.read"), controller.get);
productRoutes.patch("/:id", requirePermission("catalog.write"), controller.update);
