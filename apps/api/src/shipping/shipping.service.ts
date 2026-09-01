import { Injectable } from '@nestjs/common';
import { Prisma, ShippingRateType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { CreateShippingMethodDto, QueryShippingDto, UpdateShippingMethodDto } from './dto/shipping.dto';
import { invalid, notFound } from '../common/http/errors';
import { decimal, money, roundMoney } from '../common/utils/money';

@Injectable()
export class ShippingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listMethods(actor: AuthUser, query: QueryShippingDto) {
    const where: Prisma.ShippingMethodWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [{ name: { contains: query.search } }, { code: { contains: query.search } }];
    }
    if (query.isActive !== undefined) where.isActive = query.isActive;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.shippingMethod.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.shippingMethod.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async findMethod(actor: AuthUser, id: string) {
    const row = await this.prisma.shippingMethod.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!row) notFound('Shipping method not found');
    return this.serialize(row);
  }

  async createMethod(actor: AuthUser, dto: CreateShippingMethodDto) {
    const code = dto.code.trim().toUpperCase();
    const exists = await this.prisma.shippingMethod.findFirst({
      where: { tenantId: actor.tenantId, code, deletedAt: null },
    });
    if (exists) invalid('Shipping method code already exists');
    const row = await this.prisma.shippingMethod.create({
      data: {
        tenantId: actor.tenantId,
        code,
        name: dto.name.trim(),
        type: dto.type ?? ShippingRateType.FLAT,
        rate: dto.rate,
        minOrderForFree: dto.minOrderForFree,
        estimatedDays: dto.estimatedDays,
        carrier: dto.carrier,
        isActive: dto.isActive ?? true,
      },
    });
    await this.audit.record({
      action: 'SHIPPING_METHOD_CREATED',
      module: 'shipping',
      entityType: 'ShippingMethod',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { code, name: row.name },
    });
    return this.serialize(row);
  }

  async updateMethod(actor: AuthUser, id: string, dto: UpdateShippingMethodDto) {
    await this.findMethod(actor, id);
    const row = await this.prisma.shippingMethod.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        type: dto.type,
        rate: dto.rate,
        minOrderForFree: dto.minOrderForFree,
        estimatedDays: dto.estimatedDays,
        carrier: dto.carrier,
        isActive: dto.isActive,
      },
    });
    await this.audit.record({
      action: 'SHIPPING_METHOD_UPDATED',
      module: 'shipping',
      entityType: 'ShippingMethod',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return this.serialize(row);
  }

  async quote(tenantId: string, methodId: string | undefined, merchandise: Prisma.Decimal) {
    if (!methodId) return decimal(0);
    const method = await this.prisma.shippingMethod.findFirst({
      where: { id: methodId, tenantId, deletedAt: null, isActive: true },
    });
    if (!method) invalid('Shipping method not found');
    if (method.type === ShippingRateType.FREE_ABOVE && method.minOrderForFree && merchandise.gte(method.minOrderForFree)) {
      return decimal(0);
    }
    return roundMoney(method.rate);
  }

  private serialize(row: { rate: Prisma.Decimal; minOrderForFree: Prisma.Decimal | null; [key: string]: unknown }) {
    return {
      ...row,
      rate: money(row.rate),
      minOrderForFree: row.minOrderForFree ? money(row.minOrderForFree) : null,
    };
  }
}
