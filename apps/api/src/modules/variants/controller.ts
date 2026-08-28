import type { Response } from "express";
import {
  createVariantSchema,
  updateVariantSchema,
  updateInventorySchema,
  adjustInventorySchema,
} from "@ai-business-saas/validation";
import { VariantService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new VariantService();

export class VariantController {
  listByProduct = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const variants = await service.listByProduct(getTenantId(req), String(req.params.id));
    success(res, variants);
  });

  createForProduct = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createVariantSchema.parse(req.body);
    const variant = await service.create(getTenantId(req), String(req.params.id), input);
    success(res, variant, 201);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const variant = await service.get(getTenantId(req), String(req.params.id));
    success(res, variant);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateVariantSchema.parse(req.body);
    const variant = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, variant);
  });

  getInventory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const inventory = await service.getInventory(getTenantId(req), String(req.params.id));
    success(res, inventory);
  });

  updateInventory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateInventorySchema.parse(req.body);
    const inventory = await service.updateInventory(getTenantId(req), String(req.params.id), input);
    success(res, inventory);
  });

  adjustInventory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = adjustInventorySchema.parse(req.body);
    const inventory = await service.adjustInventory(getTenantId(req), String(req.params.id), input);
    success(res, inventory);
  });

  checkStock = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const stock = await service.checkStock(getTenantId(req), String(req.params.id));
    success(res, stock);
  });
}
