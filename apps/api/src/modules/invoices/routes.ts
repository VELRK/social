import { Router } from "express";
import { InvoiceController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new InvoiceController();

export const invoiceRoutes = Router();
invoiceRoutes.use(authenticate, tenantScope);
invoiceRoutes.get("/", requirePermission("invoices.read"), controller.list);
invoiceRoutes.post("/generate", requirePermission("invoices.write"), controller.generate);
invoiceRoutes.get("/:id/pdf", requirePermission("invoices.read"), controller.pdf);
invoiceRoutes.get("/:id", requirePermission("invoices.read"), controller.get);
