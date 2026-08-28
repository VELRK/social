import { randomUUID } from "node:crypto";
import type {
  CreateVariantInput,
  UpdateVariantInput,
  UpdateInventoryInput,
  AdjustInventoryInput,
} from "@ai-business-saas/validation";
import type { StockResult } from "@ai-business-saas/shared-types";
import { VariantRepository } from "./repository.js";
import { ProductRepository } from "../products/repository.js";
import { AppError } from "../../shared/utils.js";

const repo = new VariantRepository();
const productRepo = new ProductRepository();

export class VariantService {
  async listByProduct(tenantId: string, productId: string) {
    const product = await productRepo.findById(tenantId, productId);
    if (!product) throw new AppError("NOT_FOUND", "Product not found", 404);
    return repo.findByProductId(tenantId, productId);
  }

  async get(tenantId: string, variantId: string) {
    const variant = await repo.findById(tenantId, variantId);
    if (!variant) throw new AppError("NOT_FOUND", "Variant not found", 404);
    return variant;
  }

  async create(tenantId: string, productId: string, input: CreateVariantInput) {
    const product = await productRepo.findById(tenantId, productId);
    if (!product) throw new AppError("NOT_FOUND", "Product not found", 404);

    if (input.sku) {
      const existing = await repo.findBySku(tenantId, input.sku);
      if (existing) throw new AppError("CONFLICT", "SKU already exists", 409);
    }

    const id = randomUUID();
    const variant = await repo.create(tenantId, {
      id,
      productId,
      name: input.name,
      sku: input.sku,
      price: input.price,
      currency: input.currency ?? product.currency,
      attributes: input.attributes,
      status: input.status,
    });
    if (!variant) throw new AppError("CREATE_FAILED", "Failed to create variant", 500);

    if (input.initialQuantity !== undefined || input.trackInventory !== undefined) {
      const inventoryId = randomUUID();
      await repo.createInventory(tenantId, {
        id: inventoryId,
        variantId: id,
        quantity: input.initialQuantity ?? 0,
        trackInventory: input.trackInventory,
        lowStockThreshold: input.lowStockThreshold,
      });
    }

    return variant;
  }

  async update(tenantId: string, variantId: string, input: UpdateVariantInput) {
    const existing = await repo.findById(tenantId, variantId);
    if (!existing) throw new AppError("NOT_FOUND", "Variant not found", 404);

    if (input.sku && input.sku !== existing.sku) {
      const skuTaken = await repo.findBySku(tenantId, input.sku);
      if (skuTaken) throw new AppError("CONFLICT", "SKU already exists", 409);
    }

    const updated = await repo.update(tenantId, variantId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Variant not found", 404);
    return updated;
  }

  async getInventory(tenantId: string, variantId: string) {
    await this.get(tenantId, variantId);
    const inventory = await repo.getInventory(tenantId, variantId);
    if (!inventory) throw new AppError("NOT_FOUND", "Inventory record not found", 404);
    return inventory;
  }

  async updateInventory(tenantId: string, variantId: string, input: UpdateInventoryInput) {
    await this.get(tenantId, variantId);

    let inventory = await repo.getInventory(tenantId, variantId);
    if (!inventory) {
      const inventoryId = randomUUID();
      inventory = await repo.createInventory(tenantId, {
        id: inventoryId,
        variantId,
        quantity: input.quantity ?? 0,
        trackInventory: input.trackInventory,
        lowStockThreshold: input.lowStockThreshold ?? undefined,
      });
    } else {
      inventory = await repo.updateInventory(tenantId, variantId, input);
    }

    if (!inventory) throw new AppError("UPDATE_FAILED", "Failed to update inventory", 500);
    return inventory;
  }

  async adjustInventory(tenantId: string, variantId: string, input: AdjustInventoryInput) {
    await this.get(tenantId, variantId);

    let inventory = await repo.getInventory(tenantId, variantId);
    if (!inventory) {
      if (input.adjustment < 0) {
        throw new AppError("BAD_REQUEST", "Cannot reduce stock on variant with no inventory record", 400);
      }
      const inventoryId = randomUUID();
      inventory = await repo.createInventory(tenantId, {
        id: inventoryId,
        variantId,
        quantity: input.adjustment,
      });
    } else {
      inventory = await repo.adjustInventory(tenantId, variantId, input.adjustment);
    }

    if (!inventory) throw new AppError("UPDATE_FAILED", "Failed to adjust inventory", 500);
    return inventory;
  }

  async checkStock(tenantId: string, variantId: string): Promise<StockResult> {
    await this.get(tenantId, variantId);
    const inventory = await repo.getInventory(tenantId, variantId);

    if (!inventory || !inventory.trackInventory) {
      return {
        variantId,
        inStock: true,
        quantity: inventory?.quantity ?? 0,
        available: inventory?.availableQuantity ?? 0,
        reserved: inventory?.reservedQuantity ?? 0,
      };
    }

    const available = inventory.availableQuantity;
    return {
      variantId,
      inStock: available > 0,
      quantity: inventory.quantity,
      available,
      reserved: inventory.reservedQuantity,
    };
  }
}
