import { Router } from "express";
import { OrderController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new OrderController();

export const orderRoutes = Router();
orderRoutes.use(authenticate, tenantScope);

orderRoutes.get("/", requirePermission("orders.read"), controller.list);
orderRoutes.post("/", requirePermission("orders.write"), controller.create);
orderRoutes.get("/:id/history", requirePermission("orders.read"), controller.history);
orderRoutes.get("/:id", requirePermission("orders.read"), controller.get);
orderRoutes.patch("/:id", requirePermission("orders.write"), controller.update);
