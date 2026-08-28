import type { Response } from "express";
import { generateInvoiceSchema, invoiceSearchSchema } from "@ai-business-saas/validation";
import { InvoiceService } from "./service.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const service = new InvoiceService();

export class InvoiceController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = invoiceSearchSchema.parse(req.query);
    const result = await service.list(getTenantId(req), query);
    success(res, result.items, 200, result.meta);
  });

  get = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const invoice = await service.get(getTenantId(req), String(req.params.id));
    success(res, invoice);
  });

  generate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = generateInvoiceSchema.parse(req.body);
    const invoice = await service.generate(getTenantId(req), input);
    success(res, invoice, 201);
  });

  pdf = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const html = await service.renderPdf(getTenantId(req), String(req.params.id));
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", `inline; filename="invoice-${req.params.id}.html"`);
    res.send(html);
  });
}
