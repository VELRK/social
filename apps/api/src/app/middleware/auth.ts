import type { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { loadConfig } from "@ai-business-saas/config";
import type { JwtPayload } from "@ai-business-saas/shared-types";
import { AppError, type AuthenticatedRequest } from "../../shared/utils.js";

export function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(new AppError("UNAUTHORIZED", "Authentication required", 401));
    return;
  }

  const token = header.slice(7);
  try {
    const config = loadConfig();
    const payload = jwt.verify(token, config.jwt.secret) as JwtPayload;

    req.auth = {
      user: {
        id: payload.sub,
        email: payload.email,
        firstName: "",
        lastName: "",
      },
      tenant: {
        id: payload.tenantId,
        name: "",
        slug: "",
      },
      roles: payload.roles,
      permissions: payload.permissions,
    };

    next();
  } catch {
    next(new AppError("UNAUTHORIZED", "Invalid or expired token", 401));
  }
}

export function requirePermission(...required: string[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError("UNAUTHORIZED", "Authentication required", 401));
      return;
    }

    const hasAll = required.every((p) => req.auth!.permissions.includes(p));
    if (!hasAll) {
      next(new AppError("FORBIDDEN", "Insufficient permissions", 403));
      return;
    }

    next();
  };
}
