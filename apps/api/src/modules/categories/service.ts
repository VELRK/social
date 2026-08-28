import { randomUUID } from "node:crypto";
import type { CreateCategoryInput, UpdateCategoryInput } from "@ai-business-saas/validation";
import { CategoryRepository } from "./repository.js";
import { AppError, slugify } from "../../shared/utils.js";

const repo = new CategoryRepository();

export class CategoryService {
  async list(tenantId: string, parentId?: string) {
    const categories = await repo.list(
      tenantId,
      parentId === undefined ? undefined : parentId || null
    );
    return categories;
  }

  async get(tenantId: string, categoryId: string) {
    const category = await repo.findById(tenantId, categoryId);
    if (!category) throw new AppError("NOT_FOUND", "Category not found", 404);
    return category;
  }

  async create(tenantId: string, input: CreateCategoryInput) {
    if (input.parentId) {
      const parent = await repo.findById(tenantId, input.parentId);
      if (!parent) throw new AppError("NOT_FOUND", "Parent category not found", 404);
    }

    let slug = input.slug ?? slugify(input.name);
    const existing = await repo.findBySlug(tenantId, slug);
    if (existing) slug = `${slug}-${randomUUID().slice(0, 8)}`;

    const id = randomUUID();
    const category = await repo.create(tenantId, { id, slug, ...input });
    if (!category) throw new AppError("CREATE_FAILED", "Failed to create category", 500);
    return category;
  }

  async update(tenantId: string, categoryId: string, input: UpdateCategoryInput) {
    const existing = await repo.findById(tenantId, categoryId);
    if (!existing) throw new AppError("NOT_FOUND", "Category not found", 404);

    if (input.parentId) {
      if (input.parentId === categoryId) {
        throw new AppError("VALIDATION_ERROR", "Category cannot be its own parent", 400);
      }
      const parent = await repo.findById(tenantId, input.parentId);
      if (!parent) throw new AppError("NOT_FOUND", "Parent category not found", 404);
    }

    const updated = await repo.update(tenantId, categoryId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Category not found", 404);
    return updated;
  }
}
