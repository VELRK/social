import { Injectable } from '@nestjs/common';
import { BillingInterval, InvoiceStatus, Prisma, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import {
  AssignSubscriptionDto,
  ChangePlanDto,
  PayInvoiceDto,
  QueryInvoicesDto,
  QuerySubscriptionsDto,
} from './dto/billing.dto';
import { invalid, notFound } from '../common/http/errors';
import { generateCode } from '../common/utils/slug';
import { money } from '../common/utils/money';

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, query: QuerySubscriptionsDto) {
    const where: Prisma.SubscriptionWhereInput = actor.isPlatformTenant
      ? {}
      : { tenantId: actor.tenantId };
    if (actor.isPlatformTenant && query.tenantId) where.tenantId = query.tenantId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { tenant: { name: { contains: query.search } } },
        { tenant: { slug: { contains: query.search } } },
        { plan: { name: { contains: query.search } } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.subscription.findMany({
        where,
        include: {
          plan: { include: { features: true } },
          tenant: { select: { id: true, name: true, slug: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.subscription.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async current(actor: AuthUser) {
    return this.findCurrentForTenant(actor.tenantId);
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.subscription.findFirst({
      where: actor.isPlatformTenant ? { id } : { id, tenantId: actor.tenantId },
      include: {
        plan: { include: { features: true } },
        tenant: { select: { id: true, name: true, slug: true } },
        invoices: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!row) notFound('Subscription not found');
    return this.serialize(row);
  }

  async assign(actor: AuthUser, dto: AssignSubscriptionDto) {
    if (!actor.isPlatformTenant) invalid('Only the platform can assign subscriptions');
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: dto.tenantId, deletedAt: null, isPlatform: false },
    });
    if (!tenant) notFound('Business not found');
    const plan = await this.prisma.plan.findFirst({ where: { id: dto.planId, deletedAt: null, isActive: true } });
    if (!plan) notFound('Plan not found');
    const sub = await this.startForTenant(dto.tenantId, plan.id, dto.trial ?? plan.price.equals(0));
    await this.audit.record({
      action: 'SUBSCRIPTION_ASSIGNED',
      module: 'subscriptions',
      entityType: 'Subscription',
      entityId: sub.id,
      tenantId: actor.tenantId,
      newValues: { tenantId: dto.tenantId, plan: plan.code, trial: dto.trial },
    });
    return this.findOne(actor, sub.id);
  }

  async changePlan(actor: AuthUser, id: string, dto: ChangePlanDto) {
    if (!actor.isPlatformTenant) invalid('Only the platform can change plans');
    const current = await this.prisma.subscription.findFirst({ where: { id } });
    if (!current) notFound('Subscription not found');
    const plan = await this.prisma.plan.findFirst({ where: { id: dto.planId, deletedAt: null, isActive: true } });
    if (!plan) notFound('Plan not found');
    const next = await this.startForTenant(current.tenantId, plan.id, false);
    await this.audit.record({
      action: 'SUBSCRIPTION_PLAN_CHANGED',
      module: 'subscriptions',
      entityType: 'Subscription',
      entityId: next.id,
      tenantId: actor.tenantId,
      newValues: { from: current.planId, to: plan.id },
    });
    return this.findOne(actor, next.id);
  }

  async cancel(actor: AuthUser, id: string) {
    if (!actor.isPlatformTenant) invalid('Only the platform can cancel subscriptions');
    const current = await this.prisma.subscription.findFirst({
      where: { id },
    });
    if (!current) notFound('Subscription not found');
    if (!['TRIALING', 'ACTIVE', 'PAST_DUE'].includes(current.status)) {
      invalid('Subscription cannot be cancelled');
    }
    const updated = await this.prisma.subscription.update({
      where: { id },
      data: { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date(), endsAt: new Date() },
      include: { plan: { include: { features: true } }, tenant: { select: { id: true, name: true, slug: true } } },
    });
    await this.audit.record({
      action: 'SUBSCRIPTION_CANCELLED',
      module: 'subscriptions',
      entityType: 'Subscription',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return this.serialize(updated);
  }

  async listInvoices(actor: AuthUser, query: QueryInvoicesDto) {
    const where: Prisma.SubscriptionInvoiceWhereInput = actor.isPlatformTenant
      ? {}
      : { tenantId: actor.tenantId };
    if (actor.isPlatformTenant && query.tenantId) where.tenantId = query.tenantId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { invoiceNumber: { contains: query.search } },
        { tenant: { name: { contains: query.search } } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.subscriptionInvoice.findMany({
        where,
        include: {
          tenant: { select: { id: true, name: true, slug: true } },
          subscription: { include: { plan: { select: { id: true, code: true, name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.subscriptionInvoice.count({ where }),
    ]);
    return {
      items: items.map((row) => ({ ...row, amount: money(row.amount) })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async payInvoice(actor: AuthUser, id: string, dto: PayInvoiceDto) {
    const invoice = await this.prisma.subscriptionInvoice.findFirst({
      where: actor.isPlatformTenant ? { id } : { id, tenantId: actor.tenantId },
    });
    if (!invoice) notFound('Invoice not found');
    if (invoice.status !== InvoiceStatus.OPEN) invalid('Only open invoices can be marked paid');
    const updated = await this.prisma.$transaction(async (tx) => {
      const paid = await tx.subscriptionInvoice.update({
        where: { id },
        data: { status: InvoiceStatus.PAID, paidAt: new Date(), note: dto.note },
      });
      await tx.subscription.update({
        where: { id: invoice.subscriptionId },
        data: { status: SubscriptionStatus.ACTIVE },
      });
      return paid;
    });
    await this.audit.record({
      action: 'INVOICE_PAID',
      module: 'billing',
      entityType: 'SubscriptionInvoice',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { ...updated, amount: money(updated.amount) };
  }

  async startForTenant(tenantId: string, planId: string, trial: boolean) {
    const plan = await this.prisma.plan.findFirst({ where: { id: planId, deletedAt: null } });
    if (!plan) notFound('Plan not found');
    const now = new Date();
    const periodEnd = this.periodEnd(now, plan.interval, trial ? plan.trialDays : undefined);
    return this.prisma.$transaction(async (tx) => {
      await tx.subscription.updateMany({
        where: { tenantId, status: { in: [SubscriptionStatus.TRIALING, SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] } },
        data: { status: SubscriptionStatus.CANCELLED, cancelledAt: now, endsAt: now },
      });
      const sub = await tx.subscription.create({
        data: {
          tenantId,
          planId: plan.id,
          status: trial ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE,
          startsAt: now,
          trialEndsAt: trial ? periodEnd : null,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
      });
      if (!trial && plan.price.gt(0)) {
        await tx.subscriptionInvoice.create({
          data: {
            tenantId,
            subscriptionId: sub.id,
            invoiceNumber: await this.nextInvoiceNumber(tx, tenantId),
            amount: plan.price,
            currency: plan.currency,
            status: InvoiceStatus.OPEN,
            dueAt: periodEnd,
          },
        });
      }
      await this.syncPlanFlags(tx, tenantId, plan.id);
      return sub;
    });
  }

  async findCurrentForTenant(tenantId: string) {
    const row = await this.prisma.subscription.findFirst({
      where: { tenantId, status: { in: [SubscriptionStatus.TRIALING, SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] } },
      include: { plan: { include: { features: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return row ? this.serialize(row) : null;
  }

  private async syncPlanFlags(tx: Prisma.TransactionClient, tenantId: string, planId: string) {
    const features = await tx.planFeature.findMany({ where: { planId } });
    for (const feature of features) {
      await tx.featureFlag.upsert({
        where: { tenantId_code: { tenantId, code: feature.code } },
        update: { enabled: feature.enabled },
        create: { tenantId, code: feature.code, enabled: feature.enabled },
      });
    }
  }

  private periodEnd(from: Date, interval: BillingInterval, trialDays?: number) {
    const end = new Date(from);
    if (trialDays && trialDays > 0) {
      end.setDate(end.getDate() + trialDays);
      return end;
    }
    if (interval === BillingInterval.YEARLY) end.setFullYear(end.getFullYear() + 1);
    else end.setMonth(end.getMonth() + 1);
    return end;
  }

  private async nextInvoiceNumber(tx: Prisma.TransactionClient, tenantId: string) {
    for (let i = 0; i < 8; i += 1) {
      const invoiceNumber = generateCode('INV');
      const exists = await tx.subscriptionInvoice.findFirst({ where: { tenantId, invoiceNumber } });
      if (!exists) return invoiceNumber;
    }
    return `INV-${Date.now()}`;
  }

  private serialize(row: {
    plan?: { price: Prisma.Decimal; [key: string]: unknown };
    invoices?: Array<{ amount: Prisma.Decimal; [key: string]: unknown }>;
    [key: string]: unknown;
  }) {
    return {
      ...row,
      plan: row.plan ? { ...row.plan, price: money(row.plan.price) } : undefined,
      invoices: row.invoices?.map((inv) => ({ ...inv, amount: money(inv.amount) })),
    };
  }
}
