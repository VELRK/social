import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { Cart, CartItem, CartStatus } from "@ai-business-saas/shared-types";

interface CartRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  customer_id: string | null;
  conversation_id: string | null;
  status: CartStatus;
  currency: string;
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface CartItemRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  cart_id: string;
  variant_id: string;
  product_id: string;
  product_name: string;
  variant_name: string;
  sku: string | null;
  quantity: number;
  unit_price: string;
  currency: string;
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

function parseMetadata(value: string | Record<string, unknown> | null): Record<string, unknown> | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as Record<string, unknown>) : value;
}

function mapCart(row: CartRow): Cart {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    customerId: row.customer_id,
    conversationId: row.conversation_id,
    status: row.status,
    currency: row.currency,
    metadata: parseMetadata(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCartItem(row: CartItemRow): CartItem {
  const unitPrice = Number(row.unit_price);
  const quantity = Number(row.quantity);

  return {
    id: row.id,
    tenantId: row.tenant_id,
    cartId: row.cart_id,
    variantId: row.variant_id,
    productId: row.product_id,
    productName: row.product_name,
    variantName: row.variant_name,
    sku: row.sku,
    quantity,
    unitPrice,
    currency: row.currency,
    lineTotal: unitPrice * quantity,
    metadata: parseMetadata(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class CartRepository {
  async findById(tenantId: string, cartId: string): Promise<Cart | null> {
    const rows = await query<CartRow[]>(
      `SELECT * FROM carts WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, cartId]
    );
    return rows[0] ? mapCart(rows[0]) : null;
  }

  async findActiveByCustomer(tenantId: string, customerId: string): Promise<Cart | null> {
    const rows = await query<CartRow[]>(
      `SELECT * FROM carts
       WHERE tenant_id = ? AND customer_id = ? AND status = 'active' AND deleted_at IS NULL
       ORDER BY updated_at DESC LIMIT 1`,
      [tenantId, customerId]
    );
    return rows[0] ? mapCart(rows[0]) : null;
  }

  async findActiveByConversation(tenantId: string, conversationId: string): Promise<Cart | null> {
    const rows = await query<CartRow[]>(
      `SELECT * FROM carts
       WHERE tenant_id = ? AND conversation_id = ? AND status = 'active' AND deleted_at IS NULL
       ORDER BY updated_at DESC LIMIT 1`,
      [tenantId, conversationId]
    );
    return rows[0] ? mapCart(rows[0]) : null;
  }

  async search(tenantId: string, opts: {
    customerId?: string;
    conversationId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?", "deleted_at IS NULL"];
    const params: (string | number)[] = [tenantId];

    if (opts.customerId) {
      conditions.push("customer_id = ?");
      params.push(opts.customerId);
    }
    if (opts.conversationId) {
      conditions.push("conversation_id = ?");
      params.push(opts.conversationId);
    }
    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM carts WHERE ${where}`, params),
      query<CartRow[]>(
        `SELECT * FROM carts WHERE ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return {
      items: rows.map(mapCart),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async create(tenantId: string, data: {
    id: string;
    customerId?: string;
    conversationId?: string;
    currency?: string;
    metadata?: Record<string, unknown>;
  }) {
    await execute(
      `INSERT INTO carts (id, tenant_id, customer_id, conversation_id, currency, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.customerId ?? null,
        data.conversationId ?? null,
        data.currency ?? "INR",
        data.metadata ? JSON.stringify(data.metadata) : null,
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, cartId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      status: "status",
      customerId: "customer_id",
      conversationId: "conversation_id",
      metadata: "metadata",
    };

    const fields: string[] = [];
    const values: (string | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        if (key === "metadata") {
          values.push(data[key] ? JSON.stringify(data[key]) : null);
        } else {
          values.push(data[key] as string | null);
        }
      }
    }

    if (fields.length === 0) return this.findById(tenantId, cartId);

    values.push(tenantId, cartId);
    await execute(
      `UPDATE carts SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId, cartId);
  }

  async findItems(tenantId: string, cartId: string): Promise<CartItem[]> {
    const rows = await query<CartItemRow[]>(
      `SELECT * FROM cart_items
       WHERE tenant_id = ? AND cart_id = ?
       ORDER BY created_at ASC`,
      [tenantId, cartId]
    );
    return rows.map(mapCartItem);
  }

  async findItemById(tenantId: string, cartId: string, itemId: string): Promise<CartItem | null> {
    const rows = await query<CartItemRow[]>(
      `SELECT * FROM cart_items
       WHERE tenant_id = ? AND cart_id = ? AND id = ? LIMIT 1`,
      [tenantId, cartId, itemId]
    );
    return rows[0] ? mapCartItem(rows[0]) : null;
  }

  async findItemByVariant(tenantId: string, cartId: string, variantId: string): Promise<CartItem | null> {
    const rows = await query<CartItemRow[]>(
      `SELECT * FROM cart_items
       WHERE tenant_id = ? AND cart_id = ? AND variant_id = ? LIMIT 1`,
      [tenantId, cartId, variantId]
    );
    return rows[0] ? mapCartItem(rows[0]) : null;
  }

  async createItem(tenantId: string, data: {
    id: string;
    cartId: string;
    variantId: string;
    productId: string;
    productName: string;
    variantName: string;
    sku?: string;
    quantity: number;
    unitPrice: number;
    currency: string;
  }) {
    await execute(
      `INSERT INTO cart_items
        (id, tenant_id, cart_id, variant_id, product_id, product_name, variant_name, sku, quantity, unit_price, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.cartId,
        data.variantId,
        data.productId,
        data.productName,
        data.variantName,
        data.sku ?? null,
        data.quantity,
        data.unitPrice,
        data.currency,
      ]
    );
    return this.findItemById(tenantId, data.cartId, data.id);
  }

  async updateItemQuantity(tenantId: string, cartId: string, itemId: string, quantity: number) {
    await execute(
      `UPDATE cart_items SET quantity = ?
       WHERE tenant_id = ? AND cart_id = ? AND id = ?`,
      [quantity, tenantId, cartId, itemId]
    );
    return this.findItemById(tenantId, cartId, itemId);
  }

  async deleteItem(tenantId: string, cartId: string, itemId: string) {
    await execute(
      `DELETE FROM cart_items WHERE tenant_id = ? AND cart_id = ? AND id = ?`,
      [tenantId, cartId, itemId]
    );
  }
}
