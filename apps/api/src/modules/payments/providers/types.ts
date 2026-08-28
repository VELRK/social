import type { PaymentRecordStatus } from "@ai-business-saas/shared-types";

export interface CreatePaymentLinkParams {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  description?: string;
  returnUrl?: string;
  customerEmail?: string;
}

export interface PaymentLinkResult {
  providerPaymentId: string;
  paymentLinkUrl: string;
  expiresAt?: Date;
}

export interface ParsedWebhookEvent {
  providerEventId: string;
  eventType: string;
  providerPaymentId: string;
  paymentId: string;
  status: PaymentRecordStatus;
  amount: number;
  currency: string;
}

export interface PaymentProvider {
  readonly name: string;
  createPaymentLink(params: CreatePaymentLinkParams): Promise<PaymentLinkResult>;
  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean;
  parseWebhookEvent(payload: unknown): ParsedWebhookEvent;
}
