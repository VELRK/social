import { Router } from "express";
import { AuthController, TenantController, UserController, RoleController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const authController = new AuthController();
const tenantController = new TenantController();
const userController = new UserController();
const roleController = new RoleController();

export const authRoutes = Router();

authRoutes.post("/signup", authController.signup);
authRoutes.post("/login", authController.login);
authRoutes.get("/me", authenticate, tenantScope, authController.me);

export const tenantRoutes = Router();
tenantRoutes.use(authenticate, tenantScope);
tenantRoutes.get("/", requirePermission("tenant.read"), tenantController.get);

export const userRoutes = Router();
userRoutes.use(authenticate, tenantScope);
userRoutes.get("/", requirePermission("users.read"), userController.list);
userRoutes.get("/:id", requirePermission("users.read"), userController.get);
userRoutes.post("/", requirePermission("users.write"), userController.create);

export const roleRoutes = Router();
roleRoutes.use(authenticate, tenantScope);
roleRoutes.get("/", requirePermission("roles.read"), roleController.list);
roleRoutes.post("/", requirePermission("roles.write"), roleController.create);
roleRoutes.get("/permissions", requirePermission("roles.read"), roleController.listPermissions);
