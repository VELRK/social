import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../auth/auth.types';
import { OrdersService } from '../orders/orders.service';
import { CheckoutCartDto, UpsertCartItemDto } from './dto/cart.dto';
import { invalid, notFound } from '../common/http/errors';
import { money } from '../common/utils/money';

@Injectable()
export class CartsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

  async get(actor: AuthUser, customerId: string) {
    await this.assertCustomer(actor.tenantId, customerId);
    const cart = await this.prisma.cart.upsert({
      where: { tenantId_customerId: { tenantId: actor.tenantId, customerId } },
      update: {},
      create: { tenantId: actor.tenantId, customerId },
      include: {
        items: {
          include: {
            variant: { select: { id: true, sku: true, price: true, salePrice: true } },
            product: { select: { id: true, name: true } },
          },
        },
      },
    });
    return {
      ...cart,
      items: cart.items.map((item) => ({
        ...item,
        unitPrice: money(item.variant.salePrice && item.variant.salePrice.gt(0) ? item.variant.salePrice : item.variant.price),
      })),
    };
  }

  async upsertItem(actor: AuthUser, dto: UpsertCartItemDto) {
    const cart = await this.get(actor, dto.customerId);
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: dto.variantId, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!variant) notFound('Variant not found');
    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: dto.variantId } },
      update: { quantity: dto.quantity },
      create: {
        tenantId: actor.tenantId,
        cartId: cart.id,
        productId: variant.productId,
        variantId: dto.variantId,
        quantity: dto.quantity,
      },
    });
    return this.get(actor, dto.customerId);
  }

  async removeItem(actor: AuthUser, customerId: string, variantId: string) {
    const cart = await this.get(actor, customerId);
    await this.prisma.cartItem.deleteMany({
      where: { cartId: cart.id, variantId, tenantId: actor.tenantId },
    });
    return this.get(actor, customerId);
  }

  async checkout(actor: AuthUser, dto: CheckoutCartDto) {
    const cart = await this.get(actor, dto.customerId);
    if (!cart.items.length) invalid('Cart is empty');
    const order = await this.orders.create(actor, {
      customerId: dto.customerId,
      items: cart.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
      shippingMethodId: dto.shippingMethodId,
      couponCode: dto.couponCode,
    });
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, tenantId: actor.tenantId } });
    return order;
  }

  private async assertCustomer(tenantId: string, customerId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, tenantId, deletedAt: null },
    });
    if (!customer) notFound('Customer not found');
  }
}
