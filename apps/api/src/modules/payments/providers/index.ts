import type { PaymentProvider } from "./types.js";
import { MockPaymentProvider } from "./mock.provider.js";
import { RazorpayPaymentProvider } from "./razorpay.provider.js";
import { AppError } from "../../../shared/utils.js";

const providers: Record<string, PaymentProvider> = {
  mock: new MockPaymentProvider(),
  razorpay: new RazorpayPaymentProvider(),
};

export function getPaymentProvider(name: string): PaymentProvider {
  const provider = providers[name];
  if (!provider) {
    throw new AppError("UNSUPPORTED_PROVIDER", `Payment provider '${name}' is not supported`, 400);
  }
  return provider;
}

export type { PaymentProvider, CreatePaymentLinkParams, PaymentLinkResult, ParsedWebhookEvent } from "./types.js";
