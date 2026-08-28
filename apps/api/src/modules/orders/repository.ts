import type { PoolConnection, RowDataPacket } from "@ai-business-saas/database";
import { query, execute, withTransaction } from "@ai-business-saas/database";
import type {
  Order,
  OrderItem,
  OrderStatus,
  PaymentStatus,
  OrderAddress,
  OrderStatusHistoryEntry,
} from "@ai-business-saas/shared-types";

interface OrderRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  order_number: string;
  customer_id: string | null;
  cart_id: string | null;
  conversation_id: string | null;
  status: OrderStatus;
  payment_status: PaymentStatus;
  currency: string;
  subtotal: string;
  tax: string;
  discount: string;
  total: string;
  shipping_address: string | OrderAddress | null;
  billing_address: string | OrderAddress | null;
  notes: string | null;
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface OrderItemRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  order_id: string;
  variant_id: string;
  product_id: string;
  product_name: string;
  variant_name: string;
  sku: string | null;
  quantity: number;
  unit_price: string;
  line_total: string;
  currency: string;
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface HistoryRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  changed_by_user_id: string | null;
  notes: string | null;
  created_at: Date;
}

function parseJson<T>(value: string | T | null): T | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapOrder(row: OrderRow): Order {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    orderNumber: row.order_number,
    customerId: row.customer_id,
    cartId: row.cart_id,
    conversationId: row.conversation_id,
    status: row.status,
    paymentStatus: row.payment_status,
    currency: row.currency,
    subtotal: Number(row.subtotal),
    tax: Number(row.tax),
    discount: Number(row.discount),
    total: Number(row.total),
    shippingAddress: parseJson<OrderAddress>(row.shipping_address),
    billingAddress: parseJson<OrderAddress>(row.billing_address),
    notes: row.notes,
    metadata: parseJson<Record<string, unknown>>(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOrderItem(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    orderId: row.order_id,
    variantId: row.variant_id,
    productId: row.product_id,
    productName: row.product_name,
    variantName: row.variant_name,
    sku: row.sku,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    lineTotal: Number(row.line_total),
    currency: row.currency,
    metadata: parseJson<Record<string, unknown>>(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapHistory(row: HistoryRow): OrderStatusHistoryEntry {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    orderId: row.order_id,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    changedByUserId: row.changed_by_user_id,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export interface CreateOrderData {
  id: string;
  orderNumber: string;
  customerId?: string;
  cartId?: string;
  conversationId?: string;
  currency: string;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  shippingAddress?: OrderAddress;
  billingAddress?: OrderAddress;
  notes?: string;
  metadata?: Record<string, unknown>;
  items: Array<{
    id: string;
    variantId: string;
    productId: string;
    productName: string;
    variantName: string;
    sku?: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    currency: string;
  }>;
  historyId: string;
  changedByUserId?: string;
}

export class OrderRepository {
  async findById(tenantId: string, orderId: string): Promise<Order | null> {
    const rows = await query<OrderRow[]>(
      `SELECT * FROM orders WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, orderId]
    );
    return rows[0] ? mapOrder(rows[0]) : null;
  }

  async findItems(tenantId: string, orderId: string): Promise<OrderItem[]> {
    const rows = await query<OrderItemRow[]>(
      `SELECT * FROM order_items
       WHERE tenant_id = ? AND order_id = ?
       ORDER BY created_at ASC`,
      [tenantId, orderId]
    );
    return rows.map(mapOrderItem);
  }

  async search(tenantId: string, opts: {
    customerId?: string;
    status?: string;
    paymentStatus?: string;
    q?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?", "deleted_at IS NULL"];
    const params: (string | number)[] = [tenantId];

    if (opts.customerId) {
      conditions.push("customer_id = ?");
      params.push(opts.customerId);
    }
    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }
    if (opts.paymentStatus) {
      conditions.push("payment_status = ?");
      params.push(opts.paymentStatus);
    }
    if (opts.q) {
      conditions.push("order_number LIKE ?");
      params.push(`%${opts.q}%`);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM orders WHERE ${where}`, params),
      query<OrderRow[]>(
        `SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return {
      items: rows.map(mapOrder),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async create(tenantId: string, data: CreateOrderData): Promise<Order> {
    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO orders
          (id, tenant_id, order_number, customer_id, cart_id, conversation_id,
           currency, subtotal, tax, discount, total, shipping_address, billing_address, notes, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.id,
          tenantId,
          data.orderNumber,
          data.customerId ?? null,
          data.cartId ?? null,
          data.conversationId ?? null,
          data.currency,
          data.subtotal,
          data.tax,
          data.discount,
          data.total,
          data.shippingAddress ? JSON.stringify(data.shippingAddress) : null,
          data.billingAddress ? JSON.stringify(data.billingAddress) : null,
          data.notes ?? null,
          data.metadata ? JSON.stringify(data.metadata) : null,
        ]
      );

      for (const item of data.items) {
        await conn.execute(
          `INSERT INTO order_items
            (id, tenant_id, order_id, variant_id, product_id, product_name, variant_name,
             sku, quantity, unit_price, line_total, currency)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.id,
            tenantId,
            data.id,
            item.variantId,
            item.productId,
            item.productName,
            item.variantName,
            item.sku ?? null,
            item.quantity,
            item.unitPrice,
            item.lineTotal,
            item.currency,
          ]
        );
      }

      await conn.execute(
        `INSERT INTO order_status_history
          (id, tenant_id, order_id, from_status, to_status, changed_by_user_id, notes)
         VALUES (?, ?, ?, NULL, 'pending_payment', ?, 'Order created')`,
        [data.historyId, tenantId, data.id, data.changedByUserId ?? null]
      );
    });

    const order = await this.findById(tenantId, data.id);
    if (!order) throw new Error("Failed to create order");
    return order;
  }

  async update(tenantId: string, orderId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      status: "status",
      notes: "notes",
      shippingAddress: "shipping_address",
      billingAddress: "billing_address",
      metadata: "metadata",
    };

    const fields: string[] = [];
    const values: (string | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        if (key === "shippingAddress" || key === "billingAddress" || key === "metadata") {
          values.push(data[key] ? JSON.stringify(data[key]) : null);
        } else {
          values.push(data[key] as string | null);
        }
      }
    }

    if (fields.length === 0) return this.findById(tenantId, orderId);

    values.push(tenantId, orderId);
    await execute(
      `UPDATE orders SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId, orderId);
  }

  async addStatusHistory(
    tenantId: string,
    data: {
      id: string;
      orderId: string;
      fromStatus: OrderStatus | null;
      toStatus: OrderStatus;
      changedByUserId?: string;
      notes?: string;
    },
    connection?: PoolConnection
  ) {
    const sql = `INSERT INTO order_status_history
      (id, tenant_id, order_id, from_status, to_status, changed_by_user_id, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`;
    const params = [
      data.id,
      tenantId,
      data.orderId,
      data.fromStatus,
      data.toStatus,
      data.changedByUserId ?? null,
      data.notes ?? null,
    ];

    if (connection) {
      await connection.execute(sql, params);
    } else {
      await execute(sql, params);
    }
  }

  async getStatusHistory(tenantId: string, orderId: string): Promise<OrderStatusHistoryEntry[]> {
    const rows = await query<HistoryRow[]>(
      `SELECT * FROM order_status_history
       WHERE tenant_id = ? AND order_id = ?
       ORDER BY created_at ASC`,
      [tenantId, orderId]
    );
    return rows.map(mapHistory);
  }
}
