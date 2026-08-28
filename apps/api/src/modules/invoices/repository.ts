import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute, withTransaction } from "@ai-business-saas/database";
import type { Invoice, InvoiceItem, InvoiceStatus, OrderAddress } from "@ai-business-saas/shared-types";

interface InvoiceRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  order_id: string;
  invoice_number: string;
  customer_id: string | null;
  status: InvoiceStatus;
  currency: string;
  subtotal: string;
  tax: string;
  discount: string;
  total: string;
  issued_at: Date;
  due_at: Date | null;
  paid_at: Date | null;
  billing_address: string | OrderAddress | null;
  notes: string | null;
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface InvoiceItemRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  currency: string;
  sort_order: number;
  created_at: Date;
}

function parseJson<T>(value: string | T | null): T | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapInvoice(row: InvoiceRow): Invoice {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    orderId: row.order_id,
    invoiceNumber: row.invoice_number,
    customerId: row.customer_id,
    status: row.status,
    currency: row.currency,
    subtotal: Number(row.subtotal),
    tax: Number(row.tax),
    discount: Number(row.discount),
    total: Number(row.total),
    issuedAt: row.issued_at,
    dueAt: row.due_at,
    paidAt: row.paid_at,
    billingAddress: parseJson<OrderAddress>(row.billing_address),
    notes: row.notes,
    metadata: parseJson<Record<string, unknown>>(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapItem(row: InvoiceItemRow): InvoiceItem {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    invoiceId: row.invoice_id,
    description: row.description,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    lineTotal: Number(row.line_total),
    currency: row.currency,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

export class InvoiceRepository {
  async findById(tenantId: string, invoiceId: string): Promise<Invoice | null> {
    const rows = await query<InvoiceRow[]>(
      `SELECT * FROM invoices WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, invoiceId]
    );
    return rows[0] ? mapInvoice(rows[0]) : null;
  }

  async findByOrderId(tenantId: string, orderId: string): Promise<Invoice | null> {
    const rows = await query<InvoiceRow[]>(
      `SELECT * FROM invoices WHERE tenant_id = ? AND order_id = ? LIMIT 1`,
      [tenantId, orderId]
    );
    return rows[0] ? mapInvoice(rows[0]) : null;
  }

  async findItems(tenantId: string, invoiceId: string): Promise<InvoiceItem[]> {
    const rows = await query<InvoiceItemRow[]>(
      `SELECT * FROM invoice_items WHERE tenant_id = ? AND invoice_id = ? ORDER BY sort_order ASC`,
      [tenantId, invoiceId]
    );
    return rows.map(mapItem);
  }

  async search(tenantId: string, opts: {
    orderId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?"];
    const params: (string | number)[] = [tenantId];

    if (opts.orderId) {
      conditions.push("order_id = ?");
      params.push(opts.orderId);
    }
    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM invoices WHERE ${where}`, params),
      query<InvoiceRow[]>(
        `SELECT * FROM invoices WHERE ${where} ORDER BY issued_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapInvoice), total: Number(countRows[0]?.total ?? 0) };
  }

  async create(data: {
    id: string;
    tenantId: string;
    orderId: string;
    invoiceNumber: string;
    customerId?: string;
    status: InvoiceStatus;
    currency: string;
    subtotal: number;
    tax: number;
    discount: number;
    total: number;
    billingAddress?: OrderAddress;
    paidAt?: Date;
    items: Array<{
      id: string;
      description: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
      currency: string;
      sortOrder: number;
    }>;
  }) {
    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO invoices
          (id, tenant_id, order_id, invoice_number, customer_id, status, currency,
           subtotal, tax, discount, total, billing_address, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.id,
          data.tenantId,
          data.orderId,
          data.invoiceNumber,
          data.customerId ?? null,
          data.status,
          data.currency,
          data.subtotal,
          data.tax,
          data.discount,
          data.total,
          data.billingAddress ? JSON.stringify(data.billingAddress) : null,
          data.paidAt ?? null,
        ]
      );

      for (const item of data.items) {
        await conn.execute(
          `INSERT INTO invoice_items
            (id, tenant_id, invoice_id, description, quantity, unit_price, line_total, currency, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.id,
            data.tenantId,
            data.id,
            item.description,
            item.quantity,
            item.unitPrice,
            item.lineTotal,
            item.currency,
            item.sortOrder,
          ]
        );
      }
    });

    return this.findById(data.tenantId, data.id);
  }
}
