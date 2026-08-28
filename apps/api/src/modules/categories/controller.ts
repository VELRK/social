import type { Response } from "express";
import { createCategorySchema, updateCategorySchema } from "@ai-business-saas/validation";
import { CategoryService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new CategoryService();

export class CategoryController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parentId = req.query.parentId as string | undefined;
    const categories = await service.list(getTenantId(req), parentId);
    success(res, categories);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const category = await service.get(getTenantId(req), String(req.params.id));
    success(res, category);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createCategorySchema.parse(req.body);
    const category = await service.create(getTenantId(req), input);
    success(res, category, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateCategorySchema.parse(req.body);
    const category = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, category);
  });
}
