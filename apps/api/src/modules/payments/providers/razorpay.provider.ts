import { createHmac, timingSafeEqual } from "node:crypto";
import { loadConfig } from "@ai-business-saas/config";
import type {
  CreatePaymentLinkParams,
  PaymentLinkResult,
  PaymentProvider,
  ParsedWebhookEvent,
} from "./types.js";

interface RazorpayPaymentLinkResponse {
  id: string;
  short_url: string;
  status: string;
  expire_by?: number;
}

export class RazorpayPaymentProvider implements PaymentProvider {
  readonly name = "razorpay";

  async createPaymentLink(params: CreatePaymentLinkParams): Promise<PaymentLinkResult> {
    const config = loadConfig();
    const { keyId, keySecret } = config.payment.razorpay;
    if (!keyId || !keySecret) {
      throw new Error("Razorpay credentials not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)");
    }

    const amountPaise = Math.round(params.amount * 100);
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const response = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: params.currency,
        description: params.description ?? `Order ${params.orderNumber}`,
        reference_id: params.paymentId,
        callback_url: params.returnUrl,
        callback_method: "get",
        notes: {
          payment_id: params.paymentId,
          order_id: params.orderId,
          order_number: params.orderNumber,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Razorpay payment link failed: ${response.status} ${errText}`);
    }

    const data = (await response.json()) as RazorpayPaymentLinkResponse;
    return {
      providerPaymentId: data.id,
      paymentLinkUrl: data.short_url,
      expiresAt: data.expire_by ? new Date(data.expire_by * 1000) : undefined,
    };
  }

  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
    if (!signature || !secret) return false;
    const expected = createHmac("sha256", secret).update(payload).digest("hex");
    try {
      return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  parseWebhookEvent(payload: unknown): ParsedWebhookEvent {
    const body = payload as Record<string, unknown>;
    const eventType = String(body.event ?? "");
    const eventPayload = body.payload as Record<string, Record<string, Record<string, unknown>>> | undefined;

    const paymentLinkEntity = eventPayload?.payment_link?.entity;
    const paymentEntity = eventPayload?.payment?.entity;

    const notes = (paymentLinkEntity?.notes ?? paymentEntity?.notes) as Record<string, string> | undefined;
    const paymentId = String(
      notes?.payment_id ??
      paymentLinkEntity?.reference_id ??
      ""
    );

    if (!paymentId) {
      throw new Error("Missing payment_id in Razorpay webhook payload");
    }

    const providerPaymentId = String(
      paymentLinkEntity?.id ?? paymentEntity?.id ?? ""
    );

    const amountRaw = Number(paymentLinkEntity?.amount ?? paymentEntity?.amount ?? 0);
    const amount = amountRaw / 100;
    const currency = String(paymentLinkEntity?.currency ?? paymentEntity?.currency ?? "INR");

    const linkStatus = String(paymentLinkEntity?.status ?? "");
    const payStatus = String(paymentEntity?.status ?? "");
    const isSuccess =
      eventType === "payment_link.paid" ||
      eventType === "payment.captured" ||
      linkStatus === "paid" ||
      payStatus === "captured";

    const isCancelled =
      eventType === "payment_link.cancelled" ||
      linkStatus === "cancelled";

    return {
      providerEventId: String(body.id ?? `${eventType}-${providerPaymentId}-${Date.now()}`),
      eventType,
      providerPaymentId,
      paymentId,
      status: isSuccess ? "succeeded" : isCancelled ? "cancelled" : "failed",
      amount,
      currency,
    };
  }
}
