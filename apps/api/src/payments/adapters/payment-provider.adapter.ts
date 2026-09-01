import { PaymentMethod, PaymentProvider, PaymentStatus, Prisma } from '@prisma/client';

export type ChargeInput = {
  tenantId: string;
  orderId: string;
  amount: Prisma.Decimal;
  method: PaymentMethod;
};

export type ChargeResult = {
  provider: PaymentProvider;
  status: PaymentStatus;
  providerRef?: string;
  metadata?: Prisma.InputJsonValue;
};

export interface PaymentProviderAdapter {
  readonly provider: PaymentProvider;
  charge(input: ChargeInput): Promise<ChargeResult>;
  refund(input: ChargeInput & { paymentId: string }): Promise<ChargeResult>;
}
