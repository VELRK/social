import type { Response } from "express";
import {
  createProductSchema,
  updateProductSchema,
  productSearchSchema,
  createProductAttributeSchema,
} from "@ai-business-saas/validation";
import { ProductService } from "./service.js";
import { ProductAttributeService } from "./attribute-service.js";
import { VariantController } from "../variants/controller.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new ProductService();
const attributeService = new ProductAttributeService();
const variantController = new VariantController();

export class ProductController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = productSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const product = await service.get(getTenantId(req), String(req.params.id));
    success(res, product);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createProductSchema.parse(req.body);
    const product = await service.create(getTenantId(req), input);
    success(res, product, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateProductSchema.parse(req.body);
    const product = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, product);
  });

  listAttributes = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const attributes = await attributeService.list(getTenantId(req), String(req.params.id));
    success(res, attributes);
  });

  createAttribute = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createProductAttributeSchema.parse(req.body);
    const attribute = await attributeService.create(getTenantId(req), String(req.params.id), input);
    success(res, attribute, 201);
  });

  listVariants = variantController.listByProduct;
  createVariant = variantController.createForProduct;
}
