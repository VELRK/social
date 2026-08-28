import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../../shared/utils.js";

export function tenantScope(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.auth?.tenant.id) {
    next(new Error("Tenant context missing — authenticate middleware must run first"));
    return;
  }
  next();
}

export function getTenantId(req: AuthenticatedRequest): string {
  if (!req.auth?.tenant.id) {
    throw new Error("Tenant context missing");
  }
  return req.auth.tenant.id;
}
