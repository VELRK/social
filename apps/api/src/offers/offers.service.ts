import { Injectable } from '@nestjs/common';
import { OfferType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { CreateOfferDto, QueryOffersDto, UpdateOfferDto } from './dto/offer.dto';
import { notFound } from '../common/http/errors';
import { decimal, money, roundMoney } from '../common/utils/money';

export type OfferContext = {
  subtotal: Prisma.Decimal;
  isFirstOrder: boolean;
  lines: { productId: string; categoryId?: string | null; quantity: number; unitPrice: Prisma.Decimal }[];
};

@Injectable()
export class OffersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, query: QueryOffersDto) {
    const where: Prisma.OfferWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) where.name = { contains: query.search };
    if (query.isActive !== undefined) where.isActive = query.isActive;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.offer.findMany({
        where,
        include: { product: { select: { id: true, name: true } }, category: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.offer.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.offer.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: { product: { select: { id: true, name: true } }, category: { select: { id: true, name: true } } },
    });
    if (!row) notFound('Offer not found');
    return this.serialize(row);
  }

  async create(actor: AuthUser, dto: CreateOfferDto) {
    const row = await this.prisma.offer.create({
      data: {
        tenantId: actor.tenantId,
        name: dto.name.trim(),
        type: dto.type,
        value: dto.value ?? 0,
        buyQty: dto.buyQty,
        getQty: dto.getQty,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        isActive: dto.isActive ?? true,
        productId: dto.productId,
        categoryId: dto.categoryId,
      },
    });
    await this.audit.record({
      action: 'OFFER_CREATED',
      module: 'offers',
      entityType: 'Offer',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { name: row.name, type: row.type },
    });
    return this.findOne(actor, row.id);
  }

  async update(actor: AuthUser, id: string, dto: UpdateOfferDto) {
    await this.findOne(actor, id);
    await this.prisma.offer.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        type: dto.type,
        value: dto.value,
        buyQty: dto.buyQty,
        getQty: dto.getQty,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
        isActive: dto.isActive,
        productId: dto.productId === undefined ? undefined : dto.productId,
        categoryId: dto.categoryId === undefined ? undefined : dto.categoryId,
      },
    });
    await this.audit.record({
      action: 'OFFER_UPDATED',
      module: 'offers',
      entityType: 'Offer',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return this.findOne(actor, id);
  }

  async remove(actor: AuthUser, id: string) {
    await this.findOne(actor, id);
    await this.prisma.offer.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await this.audit.record({
      action: 'OFFER_DELETED',
      module: 'offers',
      entityType: 'Offer',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async bestDiscount(tenantId: string, ctx: OfferContext) {
    const now = new Date();
    const offers = await this.prisma.offer.findMany({
      where: {
        tenantId,
        deletedAt: null,
        isActive: true,
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
      },
    });
    let best = decimal(0);
    let applied: { id: string; name: string } | null = null;
    for (const offer of offers) {
      if (offer.endsAt && offer.endsAt < now) continue;
      const amount = this.compute(offer, ctx);
      if (amount.gt(best)) {
        best = amount;
        applied = { id: offer.id, name: offer.name };
      }
    }
    return { discount: roundMoney(best), offer: applied };
  }

  private compute(
    offer: {
      type: OfferType;
      value: Prisma.Decimal;
      productId: string | null;
      categoryId: string | null;
      buyQty: number | null;
      getQty: number | null;
    },
    ctx: OfferContext,
  ): Prisma.Decimal {
    const matches = ctx.lines.filter((line) => {
      if (offer.productId && line.productId !== offer.productId) return false;
      if (offer.categoryId && line.categoryId !== offer.categoryId) return false;
      return true;
    });
    if ((offer.productId || offer.categoryId) && matches.length === 0) return decimal(0);
    const eligibleSubtotal = matches.length
      ? matches.reduce((sum, line) => sum.add(line.unitPrice.mul(line.quantity)), decimal(0))
      : ctx.subtotal;

    switch (offer.type) {
      case OfferType.PERCENT_OFF:
      case OfferType.FESTIVAL:
        return eligibleSubtotal.mul(offer.value).div(100);
      case OfferType.FLAT_OFF:
        return Prisma.Decimal.min(offer.value, eligibleSubtotal);
      case OfferType.FIRST_ORDER:
        return ctx.isFirstOrder ? eligibleSubtotal.mul(offer.value).div(100) : decimal(0);
      case OfferType.BOGO: {
        const buy = offer.buyQty ?? 1;
        const get = offer.getQty ?? 1;
        let free = decimal(0);
        for (const line of matches.length ? matches : ctx.lines) {
          const groups = Math.floor(line.quantity / (buy + get));
          const extra = line.quantity % (buy + get) > buy ? line.quantity % (buy + get) - buy : 0;
          free = free.add(line.unitPrice.mul(groups * get + extra));
        }
        return free;
      }
      default:
        return decimal(0);
    }
  }

  private serialize(row: { value: Prisma.Decimal; [key: string]: unknown }) {
    return { ...row, value: money(row.value) };
  }
}
