import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { CreatePlanDto, QueryPlansDto, UpdatePlanDto } from './dto/billing.dto';
import { invalid, notFound } from '../common/http/errors';
import { money } from '../common/utils/money';

@Injectable()
export class PlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: QueryPlansDto, publicOnly = false) {
    const where: Prisma.PlanWhereInput = { deletedAt: null };
    if (query.search) {
      where.OR = [{ name: { contains: query.search } }, { code: { contains: query.search } }];
    }
    if (query.isActive !== undefined) where.isActive = query.isActive;
    if (publicOnly) {
      where.isActive = true;
      where.isPublic = true;
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.plan.findMany({
        where,
        include: { features: true },
        orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.plan.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(id: string) {
    const row = await this.prisma.plan.findFirst({
      where: { id, deletedAt: null },
      include: { features: true },
    });
    if (!row) notFound('Plan not found');
    return this.serialize(row);
  }

  async create(actor: AuthUser, dto: CreatePlanDto) {
    this.assertPlatform(actor);
    const code = dto.code.trim().toUpperCase();
    const exists = await this.prisma.plan.findFirst({ where: { code, deletedAt: null } });
    if (exists) invalid('Plan code already exists');
    const row = await this.prisma.plan.create({
      data: {
        code,
        name: dto.name.trim(),
        description: dto.description,
        price: dto.price,
        interval: dto.interval ?? 'MONTHLY',
        currency: dto.currency ?? 'INR',
        trialDays: dto.trialDays ?? 14,
        maxUsers: dto.maxUsers,
        maxProducts: dto.maxProducts,
        maxOrders: dto.maxOrders,
        isActive: dto.isActive ?? true,
        isPublic: dto.isPublic ?? true,
        sortOrder: dto.sortOrder ?? 0,
        features: dto.features?.length
          ? {
              create: dto.features.map((f) => ({
                code: f.code,
                enabled: f.enabled ?? true,
              })),
            }
          : undefined,
      },
      include: { features: true },
    });
    await this.audit.record({
      action: 'PLAN_CREATED',
      module: 'plans',
      entityType: 'Plan',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { code, name: row.name },
    });
    return this.serialize(row);
  }

  async update(actor: AuthUser, id: string, dto: UpdatePlanDto) {
    this.assertPlatform(actor);
    await this.findOne(id);
    const row = await this.prisma.$transaction(async (tx) => {
      if (dto.features) {
        await tx.planFeature.deleteMany({ where: { planId: id } });
        if (dto.features.length) {
          await tx.planFeature.createMany({
            data: dto.features.map((f) => ({
              planId: id,
              code: f.code,
              enabled: f.enabled ?? true,
            })),
          });
        }
      }
      return tx.plan.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          description: dto.description,
          price: dto.price,
          interval: dto.interval,
          trialDays: dto.trialDays,
          maxUsers: dto.maxUsers,
          maxProducts: dto.maxProducts,
          maxOrders: dto.maxOrders,
          isActive: dto.isActive,
          isPublic: dto.isPublic,
          sortOrder: dto.sortOrder,
        },
        include: { features: true },
      });
    });
    await this.audit.record({
      action: 'PLAN_UPDATED',
      module: 'plans',
      entityType: 'Plan',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return this.serialize(row);
  }

  async remove(actor: AuthUser, id: string) {
    this.assertPlatform(actor);
    await this.findOne(id);
    const active = await this.prisma.subscription.count({
      where: { planId: id, status: { in: ['TRIALING', 'ACTIVE'] } },
    });
    if (active) invalid('Plan has active subscriptions and cannot be deleted');
    await this.prisma.plan.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await this.audit.record({
      action: 'PLAN_DELETED',
      module: 'plans',
      entityType: 'Plan',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  private assertPlatform(actor: AuthUser) {
    if (!actor.isPlatformTenant) invalid('Only the platform can manage plans');
  }

  private serialize(row: {
    price: Prisma.Decimal;
    [key: string]: unknown;
  }) {
    return { ...row, price: money(row.price) };
  }
}
