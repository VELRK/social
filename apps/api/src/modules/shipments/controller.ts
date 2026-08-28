import type { Response } from "express";
import { createShipmentSchema, shipmentSearchSchema } from "@ai-business-saas/validation";
import { ShipmentService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new ShipmentService();

export class ShipmentController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = shipmentSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const shipment = await service.get(getTenantId(req), String(req.params.id));
    success(res, shipment);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createShipmentSchema.parse(req.body);
    const shipment = await service.create(getTenantId(req), input);
    success(res, shipment, 201);
  });

  tracking = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tracking = await service.getTracking(getTenantId(req), String(req.params.id));
    success(res, tracking);
  });
}
