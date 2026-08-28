import type { Response } from "express";
import {
  createOrderSchema,
  updateOrderSchema,
  orderSearchSchema,
} from "@ai-business-saas/validation";
import { OrderService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new OrderService();

export class OrderController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = orderSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const order = await service.get(getTenantId(req), String(req.params.id));
    success(res, order);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createOrderSchema.parse(req.body);
    const order = await service.create(getTenantId(req), input, req.auth?.user.id);
    success(res, order, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateOrderSchema.parse(req.body);
    const order = await service.update(
      getTenantId(req),
      String(req.params.id),
      input,
      req.auth?.user.id
    );
    success(res, order);
  });

  history = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const history = await service.getHistory(getTenantId(req), String(req.params.id));
    success(res, history);
  });
}
