import type { Request, Response, NextFunction } from "express";
import type { AuthContext } from "@ai-business-saas/shared-types";

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
  requestId?: string;
}

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}

export function success<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: Record<string, unknown>
): void {
  res.status(statusCode).json({ success: true, data, meta });
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const DEFAULT_CAPABILITIES: Record<string, string[]> = {
  retail: ["catalog", "inventory", "cart", "order", "payment", "invoice", "shipping"],
  clothing: ["catalog", "inventory", "cart", "order", "payment", "invoice", "shipping"],
  jewellery: ["catalog", "inventory", "cart", "order", "payment", "invoice", "shipping"],
  gym: ["membership", "appointment", "payment", "invoice", "followup"],
  real_estate: ["property", "lead", "appointment", "booking", "payment", "followup"],
  restaurant: ["catalog", "cart", "order", "payment", "invoice"],
  education: ["catalog", "appointment", "booking", "payment", "invoice", "followup"],
  clinic: ["catalog", "appointment", "payment", "invoice", "followup"],
  services: ["catalog", "appointment", "payment", "invoice", "followup"],
  d2c: ["catalog", "inventory", "cart", "order", "payment", "invoice", "shipping"],
  other: ["catalog", "payment"],
};
