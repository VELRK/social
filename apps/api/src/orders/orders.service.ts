import { Injectable } from '@nestjs/common';
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  ShipmentStatus,
  StockMovementType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { InventoryService } from '../inventory/inventory.service';
import { CouponsService } from '../coupons/coupons.service';
import { OffersService } from '../offers/offers.service';
import { ShippingService } from '../shipping/shipping.service';
import { PaymentsService } from '../payments/payments.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import { CreateOrderDto, QueryOrdersDto, UpdateOrderDto } from './dto/order.dto';
import { invalid, notFound } from '../common/http/errors';
import { decimal, money, roundMoney } from '../common/utils/money';
import { generateCode } from '../common/utils/slug';

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  CONFIRMED: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  PROCESSING: [OrderStatus.PACKED, OrderStatus.CANCELLED],
  PACKED: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED],
  OUT_FOR_DELIVERY: [OrderStatus.DELIVERED],
  DELIVERED: [OrderStatus.RETURN_REQUESTED, OrderStatus.REFUNDED],
  CANCELLED: [],
  RETURN_REQUESTED: [OrderStatus.RETURNED],
  RETURNED: [OrderStatus.REFUNDED],
  REFUNDED: [],
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly inventory: InventoryService,
    private readonly coupons: CouponsService,
    private readonly offers: OffersService,
    private readonly shipping: ShippingService,
    private readonly payments: PaymentsService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(actor: AuthUser, query: QueryOrdersDto) {
    const where: Prisma.OrderWhereInput = { tenantId: actor.tenantId };
    if (query.status) where.orderStatus = query.status;
    if (query.customerId) where.customerId = query.customerId;
    if (query.search) {
      where.OR = [
        { orderNumber: { contains: query.search } },
        { customer: { name: { contains: query.search } } },
        { customer: { email: { contains: query.search } } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: { customer: { select: { id: true, name: true, email: true, phone: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.order.findFirst({
      where: { id, tenantId: actor.tenantId },
      include: {
        customer: true,
        items: true,
        events: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { createdAt: 'desc' } },
        shipments: { orderBy: { createdAt: 'desc' } },
        coupon: { select: { id: true, code: true, name: true } },
        shippingMethod: { select: { id: true, name: true, code: true } },
      },
    });
    if (!row) notFound('Order not found');
    return this.serializeDetail(row);
  }

  async create(actor: AuthUser, dto: CreateOrderDto) {
    if (!actor.isPlatformTenant) await this.entitlements.assertLimit(actor.tenantId, 'orders');
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!customer) notFound('Customer not found');
    const shippingAddress = await this.resolveAddress(actor.tenantId, customer.id, dto);
    const billingAddress = dto.billingAddress ?? shippingAddress;

    const createdId = await this.prisma.$transaction(async (tx) => {
      const warehouse = dto.warehouseId
        ? await tx.warehouse.findFirst({
            where: { id: dto.warehouseId, tenantId: actor.tenantId, deletedAt: null },
          })
        : await this.inventory.ensureDefaultWarehouse(tx, actor.tenantId);
      if (!warehouse) notFound('Warehouse not found');

      const lines = [];
      for (const item of dto.items) {
        const variant = await tx.productVariant.findFirst({
          where: { id: item.variantId, tenantId: actor.tenantId, deletedAt: null },
          include: { product: true },
        });
        if (!variant || variant.product.deletedAt) notFound('Product variant not found');
        const unit = variant.salePrice && variant.salePrice.gt(0) ? variant.salePrice : variant.price;
        lines.push({
          variant,
          quantity: item.quantity,
          unitPrice: unit,
          lineTotal: unit.mul(item.quantity),
        });
      }

      const subtotal = roundMoney(lines.reduce((sum, line) => sum.add(line.lineTotal), decimal(0)));
      let discount = decimal(0);
      let couponId: string | undefined;
      if (dto.couponCode) {
        const applied = await this.coupons.evaluate(actor.tenantId, dto.couponCode, {
          subtotal,
          customerId: customer.id,
          productIds: lines.map((l) => l.variant.productId),
          categoryIds: lines.map((l) => l.variant.product.categoryId).filter(Boolean) as string[],
        });
        discount = applied.discount;
        couponId = applied.coupon.id;
      } else {
        const prior = await tx.order.count({
          where: { tenantId: actor.tenantId, customerId: customer.id, orderStatus: { not: OrderStatus.CANCELLED } },
        });
        const offer = await this.offers.bestDiscount(actor.tenantId, {
          subtotal,
          isFirstOrder: prior === 0,
          lines: lines.map((l) => ({
            productId: l.variant.productId,
            categoryId: l.variant.product.categoryId,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          })),
        });
        discount = offer.discount;
      }

      const shippingFee = await this.shipping.quote(actor.tenantId, dto.shippingMethodId, subtotal.sub(discount));
      const tax = decimal(0);
      const total = roundMoney(Prisma.Decimal.max(subtotal.sub(discount).add(shippingFee).add(tax), decimal(0)));
      const orderNumber = await this.nextOrderNumber(tx, actor.tenantId);
      const method = dto.paymentMethod ?? PaymentMethod.COD;

      const order = await tx.order.create({
        data: {
          tenantId: actor.tenantId,
          customerId: customer.id,
          orderNumber,
          subtotal,
          discount,
          tax,
          shippingFee,
          total,
          paymentMethod: method,
          couponId,
          shippingMethodId: dto.shippingMethodId,
          warehouseId: warehouse.id,
          shippingAddress: shippingAddress as object,
          billingAddress: billingAddress as object,
          notes: dto.notes,
          orderStatus: OrderStatus.PENDING,
          paymentStatus: PaymentStatus.PENDING,
        },
      });

      for (const line of lines) {
        await tx.orderItem.create({
          data: {
            tenantId: actor.tenantId,
            orderId: order.id,
            productId: line.variant.productId,
            variantId: line.variant.id,
            productName: line.variant.product.name,
            sku: line.variant.sku,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            total: line.lineTotal,
            snapshot: {
              productCode: line.variant.product.productCode,
              sku: line.variant.sku,
              name: line.variant.product.name,
              unitPrice: line.unitPrice.toString(),
            },
          },
        });
        await this.inventory.reserveForOrder(tx, {
          tenantId: actor.tenantId,
          warehouseId: warehouse.id,
          variantId: line.variant.id,
          quantity: line.quantity,
          orderId: order.id,
          createdBy: actor.userId,
        });
      }

      if (couponId) {
        await tx.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } });
        await tx.couponRedemption.create({
          data: {
            tenantId: actor.tenantId,
            couponId,
            customerId: customer.id,
            orderId: order.id,
          },
        });
      }

      await tx.orderEvent.create({
        data: {
          tenantId: actor.tenantId,
          orderId: order.id,
          toStatus: OrderStatus.PENDING,
          note: 'Order created',
          createdBy: actor.userId,
        },
      });

      const payment = await this.payments.chargeForOrder(tx, {
        tenantId: actor.tenantId,
        orderId: order.id,
        amount: total,
        method,
      });
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: payment.status } });
      await tx.customer.update({
        where: { id: customer.id },
        data: {
          totalPurchases: { increment: total },
          outstandingBalance: payment.status === PaymentStatus.PAID ? undefined : { increment: total },
        },
      });
      return order.id;
    });

    await this.audit.record({
      action: 'ORDER_CREATED',
      module: 'orders',
      entityType: 'Order',
      entityId: createdId,
      tenantId: actor.tenantId,
    });
    return this.findOne(actor, createdId);
  }

  async approve(actor: AuthUser, id: string, note?: string) {
    const current = await this.prisma.order.findFirst({
      where: { id, tenantId: actor.tenantId },
      select: { orderStatus: true },
    });
    if (!current) notFound('Order not found');
    if (current.orderStatus === OrderStatus.PENDING) {
      await this.transition(actor, id, OrderStatus.CONFIRMED, note);
    }
    return this.transition(actor, id, OrderStatus.PROCESSING, note ?? 'Moved to processing');
  }

  async update(actor: AuthUser, id: string, dto: UpdateOrderDto) {
    await this.findOne(actor, id);
    await this.prisma.order.update({ where: { id }, data: { notes: dto.notes } });
    return this.findOne(actor, id);
  }

  async transition(actor: AuthUser, id: string, to: OrderStatus, note?: string, extras?: { trackingNumber?: string; carrier?: string }) {
    const current = await this.prisma.order.findFirst({
      where: { id, tenantId: actor.tenantId },
      include: { items: true, shipments: true, payments: true },
    });
    if (!current) notFound('Order not found');
    if (!TRANSITIONS[current.orderStatus].includes(to)) {
      invalid(`Cannot move order from ${current.orderStatus} to ${to}`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id }, data: { orderStatus: to } });
      await tx.orderEvent.create({
        data: {
          tenantId: actor.tenantId,
          orderId: id,
          fromStatus: current.orderStatus,
          toStatus: to,
          note,
          createdBy: actor.userId,
        },
      });

      if (to === OrderStatus.CONFIRMED) {
        const warehouse =
          (current.warehouseId &&
            (await tx.warehouse.findFirst({
              where: { id: current.warehouseId, tenantId: actor.tenantId, deletedAt: null },
            }))) ||
          (await this.inventory.ensureDefaultWarehouse(tx, actor.tenantId));
        for (const item of current.items) {
          await this.inventory.commitOrderSale(tx, {
            tenantId: actor.tenantId,
            warehouseId: warehouse.id,
            variantId: item.variantId,
            quantity: item.quantity,
            orderId: current.id,
            orderNumber: current.orderNumber,
            createdBy: actor.userId,
          });
        }
      }

      if (to === OrderStatus.PACKED || to === OrderStatus.SHIPPED) {
        const existing = current.shipments[0];
        if (existing) {
          await tx.shipment.update({
            where: { id: existing.id },
            data: {
              status: to === OrderStatus.SHIPPED ? ShipmentStatus.SHIPPED : ShipmentStatus.PACKED,
              trackingNumber: extras?.trackingNumber,
              carrier: extras?.carrier,
              shippedAt: to === OrderStatus.SHIPPED ? new Date() : undefined,
            },
          });
        } else {
          await tx.shipment.create({
            data: {
              tenantId: actor.tenantId,
              orderId: id,
              methodId: current.shippingMethodId,
              status: to === OrderStatus.SHIPPED ? ShipmentStatus.SHIPPED : ShipmentStatus.PACKED,
              trackingNumber: extras?.trackingNumber,
              carrier: extras?.carrier,
              shippedAt: to === OrderStatus.SHIPPED ? new Date() : undefined,
            },
          });
        }
      }

      if (to === OrderStatus.OUT_FOR_DELIVERY || to === OrderStatus.DELIVERED) {
        await tx.shipment.updateMany({
          where: { orderId: id, tenantId: actor.tenantId },
          data: {
            status: to === OrderStatus.DELIVERED ? ShipmentStatus.DELIVERED : ShipmentStatus.OUT_FOR_DELIVERY,
            deliveredAt: to === OrderStatus.DELIVERED ? new Date() : undefined,
          },
        });
      }

      if (to === OrderStatus.DELIVERED && current.paymentMethod === PaymentMethod.COD) {
        await tx.payment.updateMany({
          where: { orderId: id, tenantId: actor.tenantId, method: PaymentMethod.COD },
          data: { status: PaymentStatus.PAID },
        });
        await tx.order.update({ where: { id }, data: { paymentStatus: PaymentStatus.PAID } });
        await tx.customer.update({
          where: { id: current.customerId },
          data: { outstandingBalance: { decrement: current.total } },
        });
      }

      if (to === OrderStatus.CANCELLED) {
        await this.restock(tx, actor, current, StockMovementType.CANCELLED_ORDER);
      }
      if (to === OrderStatus.RETURNED) {
        await this.restock(tx, actor, current, StockMovementType.RETURN);
      }
      if (to === OrderStatus.REFUNDED) {
        await tx.payment.updateMany({
          where: { orderId: id, tenantId: actor.tenantId },
          data: { status: PaymentStatus.REFUNDED },
        });
        await tx.order.update({ where: { id }, data: { paymentStatus: PaymentStatus.REFUNDED } });
      }
    });

    await this.audit.record({
      action: `ORDER_${to}`,
      module: 'orders',
      entityType: 'Order',
      entityId: id,
      tenantId: actor.tenantId,
      newValues: { from: current.orderStatus, to },
    });
    return this.findOne(actor, id);
  }

  async exportAll(actor: AuthUser) {
    const items = await this.prisma.order.findMany({
      where: { tenantId: actor.tenantId },
      include: { customer: { select: { name: true, email: true } }, items: true },
      orderBy: { createdAt: 'desc' },
    });
    return items.map((row) => ({
      orderNumber: row.orderNumber,
      customer: row.customer.name,
      status: row.orderStatus,
      paymentStatus: row.paymentStatus,
      total: money(row.total),
      createdAt: row.createdAt,
      items: row.items.map((i) => ({ sku: i.sku, quantity: i.quantity, total: money(i.total) })),
    }));
  }

  private async restock(
    tx: Prisma.TransactionClient,
    actor: AuthUser,
    order: {
      id: string;
      orderNumber: string;
      warehouseId: string | null;
      items: { variantId: string; quantity: number }[];
    },
    type: typeof StockMovementType.CANCELLED_ORDER | typeof StockMovementType.RETURN,
  ) {
    const warehouse =
      (order.warehouseId &&
        (await tx.warehouse.findFirst({ where: { id: order.warehouseId, tenantId: actor.tenantId } }))) ||
      (await this.inventory.ensureDefaultWarehouse(tx, actor.tenantId));
    for (const item of order.items) {
      await this.inventory.reverseOrderStock(tx, {
        tenantId: actor.tenantId,
        warehouseId: warehouse.id,
        variantId: item.variantId,
        quantity: item.quantity,
        orderId: order.id,
        orderNumber: order.orderNumber,
        type,
        createdBy: actor.userId,
      });
    }
  }

  private async resolveAddress(
    tenantId: string,
    customerId: string,
    dto: CreateOrderDto,
  ): Promise<Record<string, string | undefined>> {
    if (dto.shippingAddress) {
      const addr = dto.shippingAddress;
      return {
        name: addr.name,
        phone: addr.phone,
        line1: addr.line1,
        line2: addr.line2,
        city: addr.city,
        state: addr.state,
        postalCode: addr.postalCode,
        country: addr.country,
      };
    }
    const address = dto.shippingAddressId
      ? await this.prisma.customerAddress.findFirst({
          where: { id: dto.shippingAddressId, tenantId, customerId },
        })
      : await this.prisma.customerAddress.findFirst({
          where: { tenantId, customerId, isDefaultShipping: true },
        });
    if (!address) invalid('A shipping address is required');
    return {
      name: address.name,
      phone: address.phone ?? undefined,
      line1: address.line1,
      line2: address.line2 ?? undefined,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
    };
  }

  private async nextOrderNumber(tx: Prisma.TransactionClient, tenantId: string) {
    for (let i = 0; i < 8; i += 1) {
      const orderNumber = generateCode('ORD');
      const exists = await tx.order.findFirst({ where: { tenantId, orderNumber } });
      if (!exists) return orderNumber;
    }
    return `ORD-${Date.now()}`;
  }

  private serialize(row: {
    subtotal: Prisma.Decimal;
    discount: Prisma.Decimal;
    tax: Prisma.Decimal;
    shippingFee: Prisma.Decimal;
    total: Prisma.Decimal;
    [key: string]: unknown;
  }) {
    return {
      ...row,
      subtotal: money(row.subtotal),
      discount: money(row.discount),
      tax: money(row.tax),
      shippingFee: money(row.shippingFee),
      total: money(row.total),
    };
  }

  private serializeDetail(row: {
    items: Array<{
      unitPrice: Prisma.Decimal;
      discount: Prisma.Decimal;
      tax: Prisma.Decimal;
      total: Prisma.Decimal;
    }>;
    payments: Array<{ amount: Prisma.Decimal }>;
    subtotal: Prisma.Decimal;
    discount: Prisma.Decimal;
    tax: Prisma.Decimal;
    shippingFee: Prisma.Decimal;
    total: Prisma.Decimal;
    [key: string]: unknown;
  }) {
    return {
      ...this.serialize(row),
      items: row.items.map((item) => ({
        ...item,
        unitPrice: money(item.unitPrice),
        discount: money(item.discount),
        tax: money(item.tax),
        total: money(item.total),
      })),
      payments: row.payments.map((p) => ({ ...p, amount: money(p.amount) })),
    };
  }
}
