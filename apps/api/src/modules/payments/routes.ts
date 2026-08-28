import { Router } from "express";
import { PaymentController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new PaymentController();

export const paymentRoutes = Router();

// Public mock checkout page (no auth)
paymentRoutes.get("/:id/mock-checkout", controller.mockCheckout);

paymentRoutes.use(authenticate, tenantScope);
paymentRoutes.get("/", requirePermission("payments.read"), controller.list);
paymentRoutes.get("/:id", requirePermission("payments.read"), controller.get);
paymentRoutes.post("/", requirePermission("payments.write"), controller.create);
paymentRoutes.post("/:id/simulate", requirePermission("payments.write"), controller.simulate);
