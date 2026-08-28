import { randomUUID } from "node:crypto";
import type { CreateOrderInput, UpdateOrderInput } from "@ai-business-saas/validation";
import type { OrderDetail, OrderStatus, CartItem } from "@ai-business-saas/shared-types";
import { OrderRepository } from "./repository.js";
import { CartRepository } from "../carts/repository.js";
import { CartService } from "../carts/service.js";
import { CustomerRepository } from "../customers/repository.js";
import { ConversationRepository } from "../conversations/repository.js";
import { VariantRepository } from "../variants/repository.js";
import { ProductRepository } from "../products/repository.js";
import { AppError } from "../../shared/utils.js";
import { workflowService } from "../workflows/service.js";

const repo = new OrderRepository();
const cartRepo = new CartRepository();
const cartService = new CartService();
const customerRepo = new CustomerRepository();
const conversationRepo = new ConversationRepository();
const variantRepo = new VariantRepository();
const productRepo = new ProductRepository();

const CANCELLABLE_STATUSES: OrderStatus[] = [
  "pending_payment",
  "confirmed",
  "processing",
  "payment_failed",
];

export class OrderService {
  async list(tenantId: string, opts: {
    customerId?: string;
    status?: string;
    paymentStatus?: string;
    q?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await repo.search(tenantId, opts);
    return {
      items,
      meta: {
        page: opts.page,
        limit: opts.limit,
        total,
        totalPages: Math.ceil(total / opts.limit),
      },
    };
  }

  async get(tenantId: string, orderId: string): Promise<OrderDetail> {
    const order = await repo.findById(tenantId, orderId);
    if (!order) throw new AppError("NOT_FOUND", "Order not found", 404);
    const items = await repo.findItems(tenantId, orderId);
    return { ...order, items };
  }

  async create(tenantId: string, input: CreateOrderInput, userId?: string) {
    if (input.customerId) {
      const customer = await customerRepo.findById(tenantId, input.customerId);
      if (!customer) throw new AppError("NOT_FOUND", "Customer not found", 404);
    }
    if (input.conversationId) {
      const conversation = await conversationRepo.findById(tenantId, input.conversationId);
      if (!conversation) throw new AppError("NOT_FOUND", "Conversation not found", 404);
    }

    let lineItems: Array<{
      variantId: string;
      productId: string;
      productName: string;
      variantName: string;
      sku?: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
      currency: string;
    }> = [];
    let currency = "INR";
    let customerId = input.customerId;
    let conversationId = input.conversationId;
    let cartId: string | undefined;

    if (input.cartId) {
      const cart = await cartRepo.findById(tenantId, input.cartId);
      if (!cart) throw new AppError("NOT_FOUND", "Cart not found", 404);
      if (cart.status !== "active") {
        throw new AppError("BAD_REQUEST", "Cart is not active", 400);
      }

      const calculation = await cartService.calculate(tenantId, input.cartId);
      if (calculation.items.length === 0) {
        throw new AppError("BAD_REQUEST", "Cart has no items", 400);
      }

      cartId = cart.id;
      currency = cart.currency;
      customerId = customerId ?? cart.customerId ?? undefined;
      conversationId = conversationId ?? cart.conversationId ?? undefined;
      lineItems = calculation.items.map((item) => mapCartLineItem(item));
    } else if (input.items) {
      lineItems = await this.buildLineItems(tenantId, input.items);
      currency = lineItems[0]?.currency ?? "INR";
    }

    for (const item of lineItems) {
      await this.ensureStockAvailable(tenantId, item.variantId, item.quantity);
    }

    const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const tax = 0;
    const discount = 0;
    const total = subtotal + tax - discount;

    const orderId = randomUUID();
    const orderNumber = generateOrderNumber();

    const order = await repo.create(tenantId, {
      id: orderId,
      orderNumber,
      customerId,
      cartId,
      conversationId,
      currency,
      subtotal,
      tax,
      discount,
      total,
      shippingAddress: input.shippingAddress,
      billingAddress: input.billingAddress,
      notes: input.notes,
      metadata: input.metadata,
      items: lineItems.map((item) => ({
        id: randomUUID(),
        ...item,
      })),
      historyId: randomUUID(),
      changedByUserId: userId,
    });

    for (const item of lineItems) {
      await this.reserveStock(tenantId, item.variantId, item.quantity);
    }

    if (cartId) {
      await cartRepo.update(tenantId, cartId, { status: "converted" });
    }

    workflowService.dispatch(tenantId, "order.created", {
      orderId: order.id,
      customerId: customerId ?? undefined,
      conversationId: conversationId ?? undefined,
      total,
      currency,
    }).catch(() => {});

    return this.get(tenantId, order.id);
  }

  async update(tenantId: string, orderId: string, input: UpdateOrderInput, userId?: string) {
    const existing = await this.get(tenantId, orderId);

    if (input.status && input.status !== existing.status) {
      if (input.status === "cancelled" && !CANCELLABLE_STATUSES.includes(existing.status)) {
        throw new AppError("BAD_REQUEST", "Order cannot be cancelled in its current status", 400);
      }

      await repo.addStatusHistory(tenantId, {
        id: randomUUID(),
        orderId,
        fromStatus: existing.status,
        toStatus: input.status,
        changedByUserId: userId,
        notes: input.notes,
      });

      if (input.status === "cancelled") {
        for (const item of existing.items) {
          await variantRepo.releaseStock(tenantId, item.variantId, item.quantity);
        }
      }
    }

    const updated = await repo.update(tenantId, orderId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Order not found", 404);
    return this.get(tenantId, orderId);
  }

  async getHistory(tenantId: string, orderId: string) {
    await this.get(tenantId, orderId);
    return repo.getStatusHistory(tenantId, orderId);
  }

  private async buildLineItems(
    tenantId: string,
    items: Array<{ variantId: string; quantity: number }>
  ) {
    const lineItems = [];

    for (const item of items) {
      const variant = await variantRepo.findById(tenantId, item.variantId);
      if (!variant || variant.status !== "active") {
        throw new AppError("NOT_FOUND", `Variant ${item.variantId} not found or inactive`, 404);
      }

      const product = await productRepo.findById(tenantId, variant.productId);
      if (!product || product.status !== "active") {
        throw new AppError("NOT_FOUND", `Product for variant ${item.variantId} not found or inactive`, 404);
      }

      const unitPrice = variant.price;
      lineItems.push({
        variantId: variant.id,
        productId: product.id,
        productName: product.name,
        variantName: variant.name,
        sku: variant.sku ?? undefined,
        quantity: item.quantity,
        unitPrice,
        lineTotal: unitPrice * item.quantity,
        currency: variant.currency,
      });
    }

    return lineItems;
  }

  private async ensureStockAvailable(tenantId: string, variantId: string, quantity: number) {
    const inventory = await variantRepo.getInventory(tenantId, variantId);
    if (!inventory || !inventory.trackInventory) return;
    if (inventory.availableQuantity < quantity) {
      throw new AppError("INSUFFICIENT_STOCK", "Insufficient stock for order", 409);
    }
  }

  private async reserveStock(tenantId: string, variantId: string, quantity: number) {
    const inventory = await variantRepo.getInventory(tenantId, variantId);
    if (!inventory || !inventory.trackInventory) return;
    await variantRepo.reserveStock(tenantId, variantId, quantity);
  }
}

function mapCartLineItem(item: CartItem) {
  return {
    variantId: item.variantId,
    productId: item.productId,
    productName: item.productName,
    variantName: item.variantName,
    sku: item.sku ?? undefined,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: item.lineTotal,
    currency: item.currency,
  };
}

function generateOrderNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomUUID().slice(0, 6).toUpperCase();
  return `ORD-${date}-${suffix}`;
}
