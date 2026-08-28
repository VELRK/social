import { randomUUID } from "node:crypto";
import type { CreateProductAttributeInput } from "@ai-business-saas/validation";
import { ProductAttributeRepository } from "./attribute-repository.js";
import { ProductRepository } from "./repository.js";
import { AppError } from "../../shared/utils.js";

const attrRepo = new ProductAttributeRepository();
const productRepo = new ProductRepository();

export class ProductAttributeService {
  async list(tenantId: string, productId: string) {
    const product = await productRepo.findById(tenantId, productId);
    if (!product) throw new AppError("NOT_FOUND", "Product not found", 404);
    return attrRepo.findByProductId(tenantId, productId);
  }

  async create(tenantId: string, productId: string, input: CreateProductAttributeInput) {
    const product = await productRepo.findById(tenantId, productId);
    if (!product) throw new AppError("NOT_FOUND", "Product not found", 404);

    const id = randomUUID();
    try {
      const attribute = await attrRepo.create(tenantId, {
        id,
        productId,
        name: input.name,
        values: input.values,
        sortOrder: input.sortOrder,
      });
      if (!attribute) throw new AppError("CREATE_FAILED", "Failed to create attribute", 500);
      return attribute;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "";
      if (message.includes("uk_product_attributes_name")) {
        throw new AppError("CONFLICT", "Attribute name already exists for this product", 409);
      }
      throw err;
    }
  }
}
