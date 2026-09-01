import { PaymentProvider, PaymentStatus } from '@prisma/client';
import type { ChargeInput, ChargeResult, PaymentProviderAdapter } from './payment-provider.adapter';

export class CodAdapter implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.COD;

  async charge(input: ChargeInput): Promise<ChargeResult> {
    return {
      provider: this.provider,
      status: PaymentStatus.AUTHORIZED,
      providerRef: `COD-${input.orderId.slice(0, 8)}`,
    };
  }

  async refund(): Promise<ChargeResult> {
    return { provider: this.provider, status: PaymentStatus.REFUNDED };
  }
}

export class ManualAdapter implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.MANUAL;

  async charge(input: ChargeInput): Promise<ChargeResult> {
    return {
      provider: this.provider,
      status: PaymentStatus.PAID,
      providerRef: `MAN-${input.orderId.slice(0, 8)}`,
    };
  }

  async refund(): Promise<ChargeResult> {
    return { provider: this.provider, status: PaymentStatus.REFUNDED };
  }
}

export class RazorpayAdapter implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.RAZORPAY;

  async charge(): Promise<ChargeResult> {
    return {
      provider: this.provider,
      status: PaymentStatus.PENDING,
      metadata: { message: 'Razorpay is not configured. Complete payment via the provider dashboard later.' },
    };
  }

  async refund(): Promise<ChargeResult> {
    return { provider: this.provider, status: PaymentStatus.PENDING, metadata: { message: 'Razorpay refund stub' } };
  }
}

export class StripeAdapter implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.STRIPE;

  async charge(): Promise<ChargeResult> {
    return {
      provider: this.provider,
      status: PaymentStatus.PENDING,
      metadata: { message: 'Stripe is not configured. Complete payment via the provider dashboard later.' },
    };
  }

  async refund(): Promise<ChargeResult> {
    return { provider: this.provider, status: PaymentStatus.PENDING, metadata: { message: 'Stripe refund stub' } };
  }
}
