import { Router } from "express";
import { CartController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new CartController();

export const cartRoutes = Router();
cartRoutes.use(authenticate, tenantScope);

cartRoutes.get("/", requirePermission("carts.read"), controller.list);
cartRoutes.post("/", requirePermission("carts.write"), controller.create);
cartRoutes.get("/:id/calculate", requirePermission("carts.read"), controller.calculate);
cartRoutes.post("/:id/items", requirePermission("carts.write"), controller.addItem);
cartRoutes.patch("/:id/items/:itemId", requirePermission("carts.write"), controller.updateItem);
cartRoutes.delete("/:id/items/:itemId", requirePermission("carts.write"), controller.removeItem);
cartRoutes.get("/:id", requirePermission("carts.read"), controller.get);
cartRoutes.patch("/:id", requirePermission("carts.write"), controller.update);
