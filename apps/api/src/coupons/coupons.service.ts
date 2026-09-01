import { Injectable } from '@nestjs/common';
import { DiscountType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { CreateCouponDto, PreviewCouponDto, QueryCouponsDto, UpdateCouponDto } from './dto/coupon.dto';
import { invalid, notFound } from '../common/http/errors';
import { decimal, money, roundMoney } from '../common/utils/money';

export type QuoteLine = { productId: string; categoryId?: string | null; quantity: number; lineTotal: Prisma.Decimal };

@Injectable()
export class CouponsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, query: QueryCouponsDto) {
    const where: Prisma.CouponWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [{ code: { contains: query.search } }, { name: { contains: query.search } }];
    }
    if (query.isActive !== undefined) where.isActive = query.isActive;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.coupon.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.coupon.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.coupon.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!row) notFound('Coupon not found');
    return this.serialize(row);
  }

  async create(actor: AuthUser, dto: CreateCouponDto) {
    const code = dto.code.trim().toUpperCase();
    const exists = await this.prisma.coupon.findFirst({
      where: { tenantId: actor.tenantId, code, deletedAt: null },
    });
    if (exists) invalid('Coupon code already exists');
    const row = await this.prisma.coupon.create({
      data: {
        tenantId: actor.tenantId,
        code,
        name: dto.name.trim(),
        type: dto.type,
        value: dto.value,
        minOrder: dto.minOrder ?? 0,
        maxDiscount: dto.maxDiscount,
        usageLimit: dto.usageLimit,
        perCustomerLimit: dto.perCustomerLimit,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        isActive: dto.isActive ?? true,
        productIds: dto.productIds,
        categoryIds: dto.categoryIds,
      },
    });
    await this.audit.record({
      action: 'COUPON_CREATED',
      module: 'coupons',
      entityType: 'Coupon',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { code, name: row.name },
    });
    return this.serialize(row);
  }

  async update(actor: AuthUser, id: string, dto: UpdateCouponDto) {
    await this.findOne(actor, id);
    const row = await this.prisma.coupon.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        type: dto.type,
        value: dto.value,
        minOrder: dto.minOrder,
        maxDiscount: dto.maxDiscount,
        usageLimit: dto.usageLimit,
        perCustomerLimit: dto.perCustomerLimit,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
        isActive: dto.isActive,
        productIds: dto.productIds,
        categoryIds: dto.categoryIds,
      },
    });
    await this.audit.record({
      action: 'COUPON_UPDATED',
      module: 'coupons',
      entityType: 'Coupon',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return this.serialize(row);
  }

  async remove(actor: AuthUser, id: string) {
    await this.findOne(actor, id);
    await this.prisma.coupon.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await this.audit.record({
      action: 'COUPON_DELETED',
      module: 'coupons',
      entityType: 'Coupon',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async preview(actor: AuthUser, dto: PreviewCouponDto) {
    const result = await this.evaluate(actor.tenantId, dto.code, {
      subtotal: decimal(dto.subtotal),
      customerId: dto.customerId,
      productIds: dto.productIds ?? [],
      categoryIds: dto.categoryIds ?? [],
    });
    return { discount: money(result.discount), couponId: result.coupon.id, code: result.coupon.code };
  }

  async evaluate(
    tenantId: string,
    code: string,
    ctx: { subtotal: Prisma.Decimal; customerId?: string; productIds: string[]; categoryIds: string[] },
  ) {
    const coupon = await this.prisma.coupon.findFirst({
      where: { tenantId, code: code.trim().toUpperCase(), deletedAt: null },
    });
    if (!coupon || !coupon.isActive) invalid('Coupon is not valid');
    const now = new Date();
    if (coupon.startsAt && coupon.startsAt > now) invalid('Coupon is not active yet');
    if (coupon.endsAt && coupon.endsAt < now) invalid('Coupon has expired');
    if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) invalid('Coupon usage limit reached');
    if (ctx.subtotal.lt(coupon.minOrder)) invalid('Order does not meet the coupon minimum');
    const productIds = (coupon.productIds as string[] | null) ?? [];
    const categoryIds = (coupon.categoryIds as string[] | null) ?? [];
    if (productIds.length && !ctx.productIds.some((id) => productIds.includes(id))) {
      invalid('Coupon does not apply to these products');
    }
    if (categoryIds.length && !ctx.categoryIds.some((id) => categoryIds.includes(id))) {
      invalid('Coupon does not apply to these categories');
    }
    if (ctx.customerId && coupon.perCustomerLimit) {
      const used = await this.prisma.couponRedemption.count({
        where: { tenantId, couponId: coupon.id, customerId: ctx.customerId },
      });
      if (used >= coupon.perCustomerLimit) invalid('This customer has already used this coupon');
    }
    let discount =
      coupon.type === DiscountType.PERCENTAGE
        ? ctx.subtotal.mul(coupon.value).div(100)
        : coupon.value;
    if (coupon.maxDiscount && discount.gt(coupon.maxDiscount)) discount = coupon.maxDiscount;
    if (discount.gt(ctx.subtotal)) discount = ctx.subtotal;
    return { coupon, discount: roundMoney(discount) };
  }

  private serialize(row: {
    value: Prisma.Decimal;
    minOrder: Prisma.Decimal;
    maxDiscount: Prisma.Decimal | null;
    [key: string]: unknown;
  }) {
    return {
      ...row,
      value: money(row.value),
      minOrder: money(row.minOrder),
      maxDiscount: row.maxDiscount ? money(row.maxDiscount) : null,
    };
  }
}
