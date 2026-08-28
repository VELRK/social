import { randomUUID } from "node:crypto";
import type {
  CreateCartInput,
  UpdateCartInput,
  AddCartItemInput,
  UpdateCartItemInput,
} from "@ai-business-saas/validation";
import type { CartCalculation } from "@ai-business-saas/shared-types";
import { CartRepository } from "./repository.js";
import { CustomerRepository } from "../customers/repository.js";
import { ConversationRepository } from "../conversations/repository.js";
import { VariantRepository } from "../variants/repository.js";
import { ProductRepository } from "../products/repository.js";
import { AppError } from "../../shared/utils.js";

const repo = new CartRepository();
const customerRepo = new CustomerRepository();
const conversationRepo = new ConversationRepository();
const variantRepo = new VariantRepository();
const productRepo = new ProductRepository();

export class CartService {
  async list(tenantId: string, opts: {
    customerId?: string;
    conversationId?: string;
    status?: string;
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

  async getActive(tenantId: string, opts: { customerId?: string; conversationId?: string }) {
    if (!opts.customerId && !opts.conversationId) {
      throw new AppError("BAD_REQUEST", "customerId or conversationId is required", 400);
    }

    const cart = opts.customerId
      ? await repo.findActiveByCustomer(tenantId, opts.customerId)
      : await repo.findActiveByConversation(tenantId, opts.conversationId!);

    if (!cart) throw new AppError("NOT_FOUND", "Active cart not found", 404);
    return cart;
  }

  async get(tenantId: string, cartId: string) {
    const cart = await repo.findById(tenantId, cartId);
    if (!cart) throw new AppError("NOT_FOUND", "Cart not found", 404);
    return cart;
  }

  async create(tenantId: string, input: CreateCartInput) {
    if (input.customerId) {
      const customer = await customerRepo.findById(tenantId, input.customerId);
      if (!customer) throw new AppError("NOT_FOUND", "Customer not found", 404);
    }
    if (input.conversationId) {
      const conversation = await conversationRepo.findById(tenantId, input.conversationId);
      if (!conversation) throw new AppError("NOT_FOUND", "Conversation not found", 404);
    }

    const id = randomUUID();
    const cart = await repo.create(tenantId, { id, ...input });
    if (!cart) throw new AppError("CREATE_FAILED", "Failed to create cart", 500);
    return cart;
  }

  async update(tenantId: string, cartId: string, input: UpdateCartInput) {
    const existing = await repo.findById(tenantId, cartId);
    if (!existing) throw new AppError("NOT_FOUND", "Cart not found", 404);

    if (input.customerId) {
      const customer = await customerRepo.findById(tenantId, input.customerId);
      if (!customer) throw new AppError("NOT_FOUND", "Customer not found", 404);
    }
    if (input.conversationId) {
      const conversation = await conversationRepo.findById(tenantId, input.conversationId);
      if (!conversation) throw new AppError("NOT_FOUND", "Conversation not found", 404);
    }

    const updated = await repo.update(tenantId, cartId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Cart not found", 404);
    return updated;
  }

  async addItem(tenantId: string, cartId: string, input: AddCartItemInput) {
    const cart = await this.getActiveCart(tenantId, cartId);
    const variant = await variantRepo.findById(tenantId, input.variantId);
    if (!variant || variant.status !== "active") {
      throw new AppError("NOT_FOUND", "Variant not found or inactive", 404);
    }

    const product = await productRepo.findById(tenantId, variant.productId);
    if (!product || product.status !== "active") {
      throw new AppError("NOT_FOUND", "Product not found or inactive", 404);
    }

    const quantity = input.quantity ?? 1;
    await this.ensureStockAvailable(tenantId, input.variantId, quantity);

    const existingItem = await repo.findItemByVariant(tenantId, cartId, input.variantId);
    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity;
      await this.ensureStockAvailable(tenantId, input.variantId, newQuantity);
      const updated = await repo.updateItemQuantity(tenantId, cartId, existingItem.id, newQuantity);
      if (!updated) throw new AppError("UPDATE_FAILED", "Failed to update cart item", 500);
      return updated;
    }

    const id = randomUUID();
    const item = await repo.createItem(tenantId, {
      id,
      cartId,
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      variantName: variant.name,
      sku: variant.sku ?? undefined,
      quantity,
      unitPrice: variant.price,
      currency: variant.currency,
    });
    if (!item) throw new AppError("CREATE_FAILED", "Failed to add cart item", 500);
    return item;
  }

  async updateItem(tenantId: string, cartId: string, itemId: string, input: UpdateCartItemInput) {
    await this.getActiveCart(tenantId, cartId);
    const item = await repo.findItemById(tenantId, cartId, itemId);
    if (!item) throw new AppError("NOT_FOUND", "Cart item not found", 404);

    await this.ensureStockAvailable(tenantId, item.variantId, input.quantity);
    const updated = await repo.updateItemQuantity(tenantId, cartId, itemId, input.quantity);
    if (!updated) throw new AppError("UPDATE_FAILED", "Failed to update cart item", 500);
    return updated;
  }

  async removeItem(tenantId: string, cartId: string, itemId: string) {
    await this.getActiveCart(tenantId, cartId);
    const item = await repo.findItemById(tenantId, cartId, itemId);
    if (!item) throw new AppError("NOT_FOUND", "Cart item not found", 404);
    await repo.deleteItem(tenantId, cartId, itemId);
  }

  async calculate(tenantId: string, cartId: string): Promise<CartCalculation> {
    const cart = await this.get(tenantId, cartId);
    const items = await repo.findItems(tenantId, cartId);
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const tax = 0;
    const discount = 0;

    return {
      cartId: cart.id,
      currency: cart.currency,
      itemCount,
      subtotal,
      tax,
      discount,
      total: subtotal + tax - discount,
      items,
    };
  }

  private async getActiveCart(tenantId: string, cartId: string) {
    const cart = await repo.findById(tenantId, cartId);
    if (!cart) throw new AppError("NOT_FOUND", "Cart not found", 404);
    if (cart.status !== "active") {
      throw new AppError("BAD_REQUEST", "Cart is not active", 400);
    }
    return cart;
  }

  private async ensureStockAvailable(tenantId: string, variantId: string, requestedQuantity: number) {
    const inventory = await variantRepo.getInventory(tenantId, variantId);
    if (!inventory || !inventory.trackInventory) return;

    if (inventory.availableQuantity < requestedQuantity) {
      throw new AppError("INSUFFICIENT_STOCK", "Insufficient stock for this variant", 409);
    }
  }
}
