import { randomUUID } from "node:crypto";
import type { CreateProductInput, UpdateProductInput } from "@ai-business-saas/validation";
import { ProductRepository } from "./repository.js";
import { CategoryRepository } from "../categories/repository.js";
import { AppError, slugify } from "../../shared/utils.js";

const repo = new ProductRepository();
const categoryRepo = new CategoryRepository();

export class ProductService {
  async list(tenantId: string, opts: {
    q?: string;
    categoryId?: string;
    offeringType?: string;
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

  async get(tenantId: string, productId: string) {
    const product = await repo.findById(tenantId, productId);
    if (!product) throw new AppError("NOT_FOUND", "Product not found", 404);
    return product;
  }

  async create(tenantId: string, input: CreateProductInput) {
    if (input.categoryId) {
      const category = await categoryRepo.findById(tenantId, input.categoryId);
      if (!category) throw new AppError("NOT_FOUND", "Category not found", 404);
    }

    let slug = input.slug ?? slugify(input.name);
    const existing = await repo.findBySlug(tenantId, slug);
    if (existing) slug = `${slug}-${randomUUID().slice(0, 8)}`;

    const id = randomUUID();
    const product = await repo.create(tenantId, { id, slug, ...input });
    if (!product) throw new AppError("CREATE_FAILED", "Failed to create product", 500);
    return product;
  }

  async update(tenantId: string, productId: string, input: UpdateProductInput) {
    const existing = await repo.findById(tenantId, productId);
    if (!existing) throw new AppError("NOT_FOUND", "Product not found", 404);

    if (input.categoryId) {
      const category = await categoryRepo.findById(tenantId, input.categoryId);
      if (!category) throw new AppError("NOT_FOUND", "Category not found", 404);
    }

    const updated = await repo.update(tenantId, productId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Product not found", 404);
    return updated;
  }
}
