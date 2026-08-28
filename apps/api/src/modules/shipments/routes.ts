import { Router } from "express";
import { ShipmentController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new ShipmentController();

export const shipmentRoutes = Router();
shipmentRoutes.use(authenticate, tenantScope);
shipmentRoutes.get("/", requirePermission("shipping.read"), controller.list);
shipmentRoutes.post("/", requirePermission("shipping.write"), controller.create);
shipmentRoutes.get("/:id/tracking", requirePermission("shipping.read"), controller.tracking);
shipmentRoutes.get("/:id", requirePermission("shipping.read"), controller.get);
