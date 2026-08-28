import { Router } from "express";
import { CustomerController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new CustomerController();

export const customerRoutes = Router();
customerRoutes.use(authenticate, tenantScope);
customerRoutes.get("/", requirePermission("customers.read"), controller.list);
customerRoutes.get("/:id", requirePermission("customers.read"), controller.get);
customerRoutes.post("/", requirePermission("customers.write"), controller.create);
customerRoutes.patch("/:id", requirePermission("customers.write"), controller.update);
customerRoutes.post("/:id/identities", requirePermission("customers.write"), controller.addIdentity);
