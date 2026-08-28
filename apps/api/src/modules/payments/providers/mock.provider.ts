import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { loadConfig } from "@ai-business-saas/config";
import type {
  CreatePaymentLinkParams,
  PaymentLinkResult,
  PaymentProvider,
  ParsedWebhookEvent,
} from "./types.js";

export class MockPaymentProvider implements PaymentProvider {
  readonly name = "mock";

  async createPaymentLink(params: CreatePaymentLinkParams): Promise<PaymentLinkResult> {
    const config = loadConfig();
    const providerPaymentId = `mock_${params.paymentId}`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const paymentLinkUrl = new URL(`/api/v1/payments/${params.paymentId}/mock-checkout`, config.payment.publicApiUrl);
    if (params.returnUrl) paymentLinkUrl.searchParams.set("returnUrl", params.returnUrl);

    return {
      providerPaymentId,
      paymentLinkUrl: paymentLinkUrl.toString(),
      expiresAt,
    };
  }

  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
    const expected = createHmac("sha256", secret).update(payload).digest("hex");
    try {
      return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  parseWebhookEvent(payload: unknown): ParsedWebhookEvent {
    const body = payload as Record<string, unknown>;
    const paymentId = String(body.paymentId ?? "");
    const status = String(body.status ?? "failed");

    if (!paymentId) {
      throw new Error("Missing paymentId in webhook payload");
    }

    const mappedStatus =
      status === "succeeded" ? "succeeded" :
      status === "cancelled" ? "cancelled" :
      "failed";

    return {
      providerEventId: String(body.eventId ?? randomUUID()),
      eventType: String(body.eventType ?? "payment.updated"),
      providerPaymentId: `mock_${paymentId}`,
      paymentId,
      status: mappedStatus,
      amount: Number(body.amount ?? 0),
      currency: String(body.currency ?? "INR"),
    };
  }
}
