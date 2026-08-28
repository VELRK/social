import type { Request, Response } from "express";
import { createPaymentSchema, paymentSearchSchema } from "@ai-business-saas/validation";
import { PaymentService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new PaymentService();

export class PaymentController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = paymentSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const payment = await service.get(getTenantId(req), String(req.params.id));
    success(res, payment);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createPaymentSchema.parse(req.body);
    const idempotencyKey = req.headers["idempotency-key"] as string | undefined;
    const payment = await service.create(getTenantId(req), input, idempotencyKey);
    success(res, payment, 201);
  });

  simulate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const result = await service.simulatePayment(getTenantId(req), String(req.params.id));
    success(res, result);
  });

  mockCheckout = asyncHandler(async (req: Request, res: Response) => {
    const payment = await service.getMockCheckoutInfo(String(req.params.id));
    if (!payment) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Payment not found" } });
      return;
    }
    if (payment.status === "succeeded") {
      res.redirect(String(req.query.returnUrl ?? "/"));
      return;
    }
    res.json({
      success: true,
      data: {
        paymentId: payment.id,
        orderId: payment.orderId,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        message: "Mock checkout — call POST /api/v1/payments/:id/simulate (authenticated) to complete payment",
      },
    });
  });
}

export class PaymentWebhookController {
  handle = asyncHandler(async (req: Request, res: Response) => {
    const provider = String(req.params.provider);
    const signature =
      (req.headers["x-razorpay-signature"] as string) ??
      (req.headers["x-mock-signature"] as string) ??
      (req.headers["x-webhook-signature"] as string) ??
      "";
    const rawBody =
      (req as Request & { rawBody?: string }).rawBody ??
      (typeof req.body === "string" ? req.body : JSON.stringify(req.body));

    const result = await service.handleWebhook(provider, rawBody, signature);
    success(res, result);
  });
}
