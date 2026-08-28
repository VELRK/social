import type { Response } from "express";
import { signupSchema, loginSchema, createUserSchema, createRoleSchema, paginationSchema } from "@ai-business-saas/validation";
import { AuthService, TenantService, UserService, RoleService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const authService = new AuthService();
const tenantService = new TenantService();
const userService = new UserService();
const roleService = new RoleService();

export class AuthController {
  signup = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = signupSchema.parse(req.body);
    const result = await authService.signup(input);
    success(res, result, 201);
  });

  login = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = loginSchema.parse(req.body);
    const result = await authService.login(input);
    success(res, result);
  });

  me = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const result = await authService.me(req.auth!.user.id, req.auth!.tenant.id);
    success(res, result);
  });
}

export class TenantController {
  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tenant = await tenantService.get(getTenantId(req));
    success(res, tenant);
  });
}

export class UserController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { page, limit } = paginationSchema.parse(req.query);
    const result = await userService.list(getTenantId(req), page, limit);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const user = await userService.get(getTenantId(req), String(req.params.id));
    success(res, user);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createUserSchema.parse(req.body);
    const user = await userService.create(getTenantId(req), input);
    success(res, user, 201);
  });
}

export class RoleController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const roles = await roleService.list(getTenantId(req));
    success(res, roles);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createRoleSchema.parse(req.body);
    const role = await roleService.create(getTenantId(req), input);
    success(res, role, 201);
  });

  listPermissions = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
    const permissions = await roleService.listPermissions();
    success(res, permissions);
  });
}
