import type { Response } from "express";
import {
  createCartSchema,
  updateCartSchema,
  cartSearchSchema,
  addCartItemSchema,
  updateCartItemSchema,
} from "@ai-business-saas/validation";
import { CartService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new CartService();

export class CartController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = cartSearchSchema.parse(req.query);

    if (query.customerId || query.conversationId) {
      const cart = await service.getActive(getTenantId(req), {
        customerId: query.customerId,
        conversationId: query.conversationId,
      });
      success(res, cart);
      return;
    }

    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const cart = await service.get(getTenantId(req), String(req.params.id));
    success(res, cart);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createCartSchema.parse(req.body);
    const cart = await service.create(getTenantId(req), input);
    success(res, cart, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateCartSchema.parse(req.body);
    const cart = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, cart);
  });

  addItem = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = addCartItemSchema.parse(req.body);
    const item = await service.addItem(getTenantId(req), String(req.params.id), input);
    success(res, item, 201);
  });

  updateItem = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateCartItemSchema.parse(req.body);
    const item = await service.updateItem(
      getTenantId(req),
      String(req.params.id),
      String(req.params.itemId),
      input
    );
    success(res, item);
  });

  removeItem = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    await service.removeItem(
      getTenantId(req),
      String(req.params.id),
      String(req.params.itemId)
    );
    success(res, { removed: true });
  });

  calculate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const calculation = await service.calculate(getTenantId(req), String(req.params.id));
    success(res, calculation);
  });
}
