import type { Response, NextFunction } from "express";
import { ZodError } from "zod";
import { createLogger } from "@ai-business-saas/logger";
import { AppError, type AuthenticatedRequest } from "../../shared/utils.js";

const log = createLogger({ module: "error-handler" });

export function errorHandler(
  err: Error,
  req: AuthenticatedRequest,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: err.errors.map((e) => e.message).join("; "),
      },
    });
    return;
  }

  log.error("Unhandled error", {
    requestId: req.requestId,
    error: err.message,
    stack: err.stack,
  });

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
    },
  });
}
