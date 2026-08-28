import type { Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { createLogger } from "@ai-business-saas/logger";
import type { AuthenticatedRequest } from "../../shared/utils.js";

const log = createLogger({ module: "request" });

export function requestContext(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  req.requestId = (req.headers["x-request-id"] as string) ?? randomUUID();
  res.setHeader("x-request-id", req.requestId);

  const start = Date.now();
  res.on("finish", () => {
    log.info("Request completed", {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
      tenantId: req.auth?.tenant.id,
      userId: req.auth?.user.id,
    });
  });

  next();
}
