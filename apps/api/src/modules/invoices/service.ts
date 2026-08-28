import { randomUUID } from "node:crypto";
import type { GenerateInvoiceInput } from "@ai-business-saas/validation";
import type { InvoiceDetail } from "@ai-business-saas/shared-types";
import { InvoiceRepository } from "./repository.js";
import { OrderRepository } from "../orders/repository.js";
import { renderInvoiceHtml } from "./template.js";
import { AppError } from "../../shared/utils.js";

const repo = new InvoiceRepository();
const orderRepo = new OrderRepository();

export class InvoiceService {
  async list(tenantId: string, opts: {
    orderId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await repo.search(tenantId, opts);
    return {
      items,
      meta: {
        page: opts.page,
        limit: opts.limit,
        total,
        totalPages: Math.ceil(total / opts.limit),
      },
    };
  }

  async get(tenantId: string, invoiceId: string): Promise<InvoiceDetail> {
    const invoice = await repo.findById(tenantId, invoiceId);
    if (!invoice) throw new AppError("NOT_FOUND", "Invoice not found", 404);
    const items = await repo.findItems(tenantId, invoiceId);
    return { ...invoice, items };
  }

  async generate(tenantId: string, input: GenerateInvoiceInput) {
    const existing = await repo.findByOrderId(tenantId, input.orderId);
    if (existing) return this.get(tenantId, existing.id);

    const order = await orderRepo.findById(tenantId, input.orderId);
    if (!order) throw new AppError("NOT_FOUND", "Order not found", 404);
    if (order.paymentStatus !== "paid") {
      throw new AppError("BAD_REQUEST", "Invoice can only be generated for paid orders", 400);
    }

    const orderItems = await orderRepo.findItems(tenantId, input.orderId);
    const invoiceId = randomUUID();
    const invoiceNumber = generateInvoiceNumber();

    const invoice = await repo.create({
      id: invoiceId,
      tenantId,
      orderId: order.id,
      invoiceNumber,
      customerId: order.customerId ?? undefined,
      status: "paid",
      currency: order.currency,
      subtotal: order.subtotal,
      tax: order.tax,
      discount: order.discount,
      total: order.total,
      billingAddress: order.billingAddress ?? undefined,
      paidAt: new Date(),
      items: orderItems.map((item, index) => ({
        id: randomUUID(),
        description: `${item.productName} — ${item.variantName}`,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
        currency: item.currency,
        sortOrder: index,
      })),
    });

    if (!invoice) throw new AppError("CREATE_FAILED", "Failed to generate invoice", 500);
    return this.get(tenantId, invoice.id);
  }

  async renderPdf(tenantId: string, invoiceId: string): Promise<string> {
    const invoice = await this.get(tenantId, invoiceId);
    return renderInvoiceHtml(invoice);
  }
}

function generateInvoiceNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomUUID().slice(0, 6).toUpperCase();
  return `INV-${date}-${suffix}`;
}
