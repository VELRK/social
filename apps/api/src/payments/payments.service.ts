import { Injectable } from '@nestjs/common';
import { PaymentMethod, PaymentProvider, PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { CreatePaymentDto, QueryPaymentsDto, RefundPaymentDto } from './dto/payment.dto';
import { invalid, notFound } from '../common/http/errors';
import { decimal, money } from '../common/utils/money';
import type { PaymentProviderAdapter } from './adapters/payment-provider.adapter';
import { CodAdapter, ManualAdapter, RazorpayAdapter, StripeAdapter } from './adapters/built-in.adapters';

@Injectable()
export class PaymentsService {
  private readonly adapters: Record<PaymentProvider, PaymentProviderAdapter>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {
    const cod = new CodAdapter();
    const manual = new ManualAdapter();
    this.adapters = {
      COD: cod,
      MANUAL: manual,
      RAZORPAY: new RazorpayAdapter(),
      STRIPE: new StripeAdapter(),
    };
  }

  adapterFor(method: PaymentMethod, provider?: PaymentProvider) {
    if (provider) return this.adapters[provider];
    if (method === PaymentMethod.COD) return this.adapters.COD;
    if (method === PaymentMethod.MANUAL) return this.adapters.MANUAL;
    return this.adapters.RAZORPAY;
  }

  async list(actor: AuthUser, query: QueryPaymentsDto) {
    const where: Prisma.PaymentWhereInput = { tenantId: actor.tenantId };
    if (query.status) where.status = query.status;
    if (query.orderId) where.orderId = query.orderId;
    if (query.search) {
      where.OR = [{ providerRef: { contains: query.search } }, { orderId: { contains: query.search } }];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        include: { order: { select: { id: true, orderNumber: true, total: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.payment.findFirst({
      where: { id, tenantId: actor.tenantId },
      include: { order: { select: { id: true, orderNumber: true, total: true } } },
    });
    if (!row) notFound('Payment not found');
    return this.serialize(row);
  }

  async chargeForOrder(
    tx: Prisma.TransactionClient,
    input: {
      tenantId: string;
      orderId: string;
      amount: Prisma.Decimal;
      method: PaymentMethod;
      provider?: PaymentProvider;
      note?: string;
    },
  ) {
    const adapter = this.adapterFor(input.method, input.provider);
    const result = await adapter.charge({
      tenantId: input.tenantId,
      orderId: input.orderId,
      amount: input.amount,
      method: input.method,
    });
    return tx.payment.create({
      data: {
        tenantId: input.tenantId,
        orderId: input.orderId,
        provider: result.provider,
        providerRef: result.providerRef,
        amount: input.amount,
        status: result.status,
        method: input.method,
        note: input.note,
        metadata: result.metadata,
      },
    });
  }

  async create(actor: AuthUser, dto: CreatePaymentDto) {
    const order = await this.prisma.order.findFirst({
      where: { id: dto.orderId, tenantId: actor.tenantId },
    });
    if (!order) notFound('Order not found');
    const amount = dto.amount ? decimal(dto.amount) : order.total;
    const payment = await this.prisma.$transaction(async (tx) => {
      const created = await this.chargeForOrder(tx, {
        tenantId: actor.tenantId,
        orderId: order.id,
        amount,
        method: dto.method,
        provider: dto.provider,
        note: dto.note,
      });
      await this.syncOrderPaymentStatus(tx, actor.tenantId, order.id);
      return created;
    });
    await this.audit.record({
      action: 'PAYMENT_CREATED',
      module: 'payments',
      entityType: 'Payment',
      entityId: payment.id,
      tenantId: actor.tenantId,
      newValues: { orderId: order.id, amount: money(amount) },
    });
    return this.findOne(actor, payment.id);
  }

  async refund(actor: AuthUser, id: string, dto: RefundPaymentDto) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, tenantId: actor.tenantId },
    });
    if (!payment) notFound('Payment not found');
    if (payment.status !== PaymentStatus.PAID && payment.status !== PaymentStatus.AUTHORIZED) {
      invalid('Only paid or authorized payments can be refunded');
    }
    const adapter = this.adapterFor(payment.method, payment.provider);
    const result = await adapter.refund({
      tenantId: actor.tenantId,
      orderId: payment.orderId,
      amount: dto.amount ? decimal(dto.amount) : payment.amount,
      method: payment.method,
      paymentId: payment.id,
    });
    const nextStatus =
      dto.amount && decimal(dto.amount).lt(payment.amount)
        ? PaymentStatus.PARTIALLY_REFUNDED
        : result.status;
    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({ where: { id }, data: { status: nextStatus, note: dto.note } });
      await this.syncOrderPaymentStatus(tx, actor.tenantId, payment.orderId);
    });
    await this.audit.record({
      action: 'PAYMENT_REFUNDED',
      module: 'payments',
      entityType: 'Payment',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return this.findOne(actor, id);
  }

  async ingestWebhook(actor: AuthUser | null, provider: PaymentProvider, eventId: string, payload: object) {
    const existing = await this.prisma.paymentWebhook.findUnique({
      where: { provider_eventId: { provider, eventId } },
    });
    if (existing) return existing;
    return this.prisma.paymentWebhook.create({
      data: {
        tenantId: actor?.tenantId,
        provider,
        eventId,
        payload: payload as Prisma.InputJsonValue,
      },
    });
  }

  async syncOrderPaymentStatus(tx: Prisma.TransactionClient, tenantId: string, orderId: string) {
    const payments = await tx.payment.findMany({ where: { tenantId, orderId } });
    const order = await tx.order.findFirstOrThrow({ where: { id: orderId, tenantId } });
    const paid = payments
      .filter((p) => p.status === PaymentStatus.PAID)
      .reduce((sum, p) => sum.add(p.amount), decimal(0));
    const authorized = payments.some((p) => p.status === PaymentStatus.AUTHORIZED);
    const refunded = payments.every(
      (p) => p.status === PaymentStatus.REFUNDED || p.status === PaymentStatus.PARTIALLY_REFUNDED,
    );
    let paymentStatus: PaymentStatus = PaymentStatus.PENDING;
    if (refunded && payments.length) paymentStatus = PaymentStatus.REFUNDED;
    else if (paid.gte(order.total)) paymentStatus = PaymentStatus.PAID;
    else if (paid.gt(0)) paymentStatus = PaymentStatus.PARTIALLY_REFUNDED;
    else if (authorized) paymentStatus = PaymentStatus.AUTHORIZED;
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus } });
  }

  private serialize(row: { amount: Prisma.Decimal; order?: { total: Prisma.Decimal }; [key: string]: unknown }) {
    return {
      ...row,
      amount: money(row.amount),
      order: row.order ? { ...row.order, total: money(row.order.total) } : undefined,
    };
  }
}
