import { Injectable } from '@nestjs/common';
import { PaymentLinkStatus, PaymentProvider, Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { invalid, notFound } from '../common/http/errors';
import { money } from '../common/utils/money';
import { publicWebOrigin } from '../common/utils/public-urls';
import { CheckoutPaymentLinkDto, CreatePaymentLinkDto, UpdatePaymentLinkDto } from './dto/payment-link.dto';
import { WhatsAppWebhooksService } from '../whatsapp/whatsapp-webhooks.service';
import { WhatsAppConversionType } from '@prisma/client';
import { normalizePhone } from '../whatsapp/phone';

@Injectable()
export class PaymentLinksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly conversions: WhatsAppWebhooksService,
  ) {}

  async listForProduct(actor: AuthUser, productId: string) {
    await this.assertProduct(actor.tenantId, productId);
    const items = await this.prisma.paymentLink.findMany({
      where: { tenantId: actor.tenantId, productId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return items.map((row) => this.serialize(row));
  }

  async create(actor: AuthUser, productId: string, dto: CreatePaymentLinkDto) {
    const product = await this.assertProduct(actor.tenantId, productId);
    const variant = dto.variantId
      ? await this.prisma.productVariant.findFirst({
          where: { id: dto.variantId, tenantId: actor.tenantId, productId, deletedAt: null },
        })
      : await this.prisma.productVariant.findFirst({
          where: { tenantId: actor.tenantId, productId, deletedAt: null },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        });
    if (!variant) invalid('Add a price/variant before creating a payment link');
    const amount = dto.amount ?? Number(variant.salePrice ?? variant.price);
    if (!(amount > 0)) invalid('Payment link amount must be greater than zero');
    const code = await this.uniqueCode();
    const row = await this.prisma.paymentLink.create({
      data: {
        tenantId: actor.tenantId,
        productId,
        variantId: variant.id,
        code,
        title: dto.title?.trim() || product.name,
        amount,
        provider: dto.provider ?? PaymentProvider.RAZORPAY,
        note: dto.note?.trim() || null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });
    await this.audit.record({
      action: 'PAYMENT_LINK_CREATED',
      module: 'payments',
      entityType: 'PaymentLink',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { code, productId, amount: money(amount) },
    });
    return this.serialize(row);
  }

  async update(actor: AuthUser, id: string, dto: UpdatePaymentLinkDto) {
    const current = await this.prisma.paymentLink.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Payment link not found');
    const row = await this.prisma.paymentLink.update({
      where: { id },
      data: {
        title: dto.title?.trim() || current.title,
        status: dto.status ?? current.status,
        note: dto.note !== undefined ? dto.note.trim() || null : current.note,
      },
    });
    await this.audit.record({
      action: 'PAYMENT_LINK_UPDATED',
      module: 'payments',
      entityType: 'PaymentLink',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return this.serialize(row);
  }

  async remove(actor: AuthUser, id: string) {
    const current = await this.prisma.paymentLink.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Payment link not found');
    await this.prisma.paymentLink.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.audit.record({
      action: 'PAYMENT_LINK_DELETED',
      module: 'payments',
      entityType: 'PaymentLink',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async publicGet(code: string) {
    const row = await this.loadPublic(code);
    return this.serializePublic(row);
  }

  async checkout(code: string, dto: CheckoutPaymentLinkDto) {
    const row = await this.loadPublic(code);
    if (row.status === PaymentLinkStatus.PAID) invalid('This payment link is already paid');
    if (row.status !== PaymentLinkStatus.ACTIVE) invalid('This payment link is not active');
    if (row.expiresAt && row.expiresAt.getTime() < Date.now()) invalid('This payment link has expired');

    const instant = row.provider === PaymentProvider.MANUAL || row.provider === PaymentProvider.COD;
    const updated = await this.prisma.paymentLink.update({
      where: { id: row.id },
      data: instant
        ? {
            status: PaymentLinkStatus.PAID,
            paidAt: new Date(),
            metadata: {
              ...(typeof row.metadata === 'object' && row.metadata ? (row.metadata as object) : {}),
              checkout: { customerName: dto.customerName ?? null, phone: dto.phone ?? null },
            },
          }
        : {
            metadata: {
              ...(typeof row.metadata === 'object' && row.metadata ? (row.metadata as object) : {}),
              checkout: {
                pending: true,
                provider: row.provider,
                customerName: dto.customerName ?? null,
                phone: dto.phone ?? null,
                message: 'Provider checkout is not configured. Complete payment from the provider dashboard later.',
              },
            },
          },
    });

    await this.conversions.recordConversion({
      tenantId: row.tenantId,
      eventKey: `${row.tenantId}:pay:${row.code}:${instant ? 'paid' : 'intent'}`,
      type: WhatsAppConversionType.PAYMENT,
      source: 'payment_link',
      phone: normalizePhone(dto.phone),
      metadata: { paymentLinkId: row.id, productId: row.productId, amount: money(row.amount), instant },
    });

    return this.serializePublic(updated);
  }

  private async loadPublic(code: string) {
    const row = await this.prisma.paymentLink.findFirst({
      where: { code, deletedAt: null },
      include: {
        product: { select: { id: true, name: true, shortDescription: true } },
        variant: { select: { id: true, sku: true } },
      },
    });
    if (!row) notFound('Payment link not found');
    return row;
  }

  private async assertProduct(tenantId: string, productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
    });
    if (!product) notFound('Product not found');
    return product;
  }

  private async uniqueCode(): Promise<string> {
    for (let i = 0; i < 8; i += 1) {
      const code = randomBytes(5).toString('hex').toUpperCase().slice(0, 10);
      const exists = await this.prisma.paymentLink.findUnique({ where: { code } });
      if (!exists) return code;
    }
    invalid('Could not generate a payment link code');
  }

  checkoutUrl(code: string) {
    return `${publicWebOrigin()}/pay/${code}`;
  }

  serialize(row: {
    id: string;
    productId: string;
    variantId: string | null;
    code: string;
    title: string;
    amount: Prisma.Decimal;
    currency: string;
    status: PaymentLinkStatus;
    provider: PaymentProvider;
    note: string | null;
    paidAt: Date | null;
    expiresAt: Date | null;
    createdAt: Date;
  }) {
    return {
      id: row.id,
      productId: row.productId,
      variantId: row.variantId,
      code: row.code,
      title: row.title,
      amount: money(row.amount),
      currency: row.currency,
      status: row.status,
      provider: row.provider,
      note: row.note,
      paidAt: row.paidAt,
      expiresAt: row.expiresAt,
      url: this.checkoutUrl(row.code),
      createdAt: row.createdAt,
    };
  }

  serializePublic(row: {
    code: string;
    title: string;
    amount: Prisma.Decimal;
    currency: string;
    status: PaymentLinkStatus;
    provider: PaymentProvider;
    note: string | null;
    paidAt: Date | null;
    expiresAt: Date | null;
    product?: { id: string; name: string; shortDescription: string | null };
    variant?: { id: string; sku: string } | null;
  }) {
    return {
      code: row.code,
      title: row.title,
      amount: money(row.amount),
      currency: row.currency,
      status: row.status,
      provider: row.provider,
      note: row.note,
      paidAt: row.paidAt,
      expiresAt: row.expiresAt,
      url: this.checkoutUrl(row.code),
      product: row.product ?? null,
      variant: row.variant ?? null,
    };
  }
}
