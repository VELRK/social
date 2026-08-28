import type { Response } from "express";
import {
  createCustomerSchema,
  updateCustomerSchema,
  customerSearchSchema,
  addCustomerIdentitySchema,
} from "@ai-business-saas/validation";
import { CustomerService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new CustomerService();

export class CustomerController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = customerSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const customer = await service.get(getTenantId(req), String(req.params.id));
    success(res, customer);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = createCustomerSchema.parse(req.body);
    const customer = await service.create(getTenantId(req), input);
    success(res, customer, 201);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = updateCustomerSchema.parse(req.body);
    const customer = await service.update(getTenantId(req), String(req.params.id), input);
    success(res, customer);
  });

  addIdentity = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = addCustomerIdentitySchema.parse(req.body);
    const customer = await service.addIdentity(getTenantId(req), String(req.params.id), input);
    success(res, customer, 201);
  });
}
