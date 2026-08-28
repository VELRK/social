import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { ProductVariant, Inventory } from "@ai-business-saas/shared-types";

interface VariantRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  product_id: string;
  sku: string | null;
  name: string;
  price: string;
  currency: string;
  attributes_json: string | Record<string, string> | null;
  status: ProductVariant["status"];
  created_at: Date;
  updated_at: Date;
}

interface InventoryRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  variant_id: string;
  quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number | null;
  track_inventory: boolean;
  created_at: Date;
  updated_at: Date;
}

function mapVariant(row: VariantRow): ProductVariant {
  let attributes: Record<string, string> | null = null;
  if (row.attributes_json) {
    attributes =
      typeof row.attributes_json === "string"
        ? (JSON.parse(row.attributes_json) as Record<string, string>)
        : row.attributes_json;
  }

  return {
    id: row.id,
    tenantId: row.tenant_id,
    productId: row.product_id,
    sku: row.sku,
    name: row.name,
    price: Number(row.price),
    currency: row.currency,
    attributes,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInventory(row: InventoryRow): Inventory {
  const quantity = Number(row.quantity);
  const reservedQuantity = Number(row.reserved_quantity);

  return {
    id: row.id,
    tenantId: row.tenant_id,
    variantId: row.variant_id,
    quantity,
    reservedQuantity,
    availableQuantity: Math.max(0, quantity - reservedQuantity),
    lowStockThreshold: row.low_stock_threshold,
    trackInventory: Boolean(row.track_inventory),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class VariantRepository {
  async findById(tenantId: string, variantId: string): Promise<ProductVariant | null> {
    const rows = await query<VariantRow[]>(
      `SELECT * FROM product_variants
       WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, variantId]
    );
    return rows[0] ? mapVariant(rows[0]) : null;
  }

  async findBySku(tenantId: string, sku: string): Promise<ProductVariant | null> {
    const rows = await query<VariantRow[]>(
      `SELECT * FROM product_variants
       WHERE tenant_id = ? AND sku = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, sku]
    );
    return rows[0] ? mapVariant(rows[0]) : null;
  }

  async findByProductId(tenantId: string, productId: string): Promise<ProductVariant[]> {
    const rows = await query<VariantRow[]>(
      `SELECT * FROM product_variants
       WHERE tenant_id = ? AND product_id = ? AND deleted_at IS NULL
       ORDER BY created_at ASC`,
      [tenantId, productId]
    );
    return rows.map(mapVariant);
  }

  async create(tenantId: string, data: {
    id: string;
    productId: string;
    name: string;
    sku?: string;
    price: number;
    currency?: string;
    attributes?: Record<string, string>;
    status?: ProductVariant["status"];
  }) {
    await execute(
      `INSERT INTO product_variants
        (id, tenant_id, product_id, sku, name, price, currency, attributes_json, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.productId,
        data.sku ?? null,
        data.name,
        data.price,
        data.currency ?? "INR",
        data.attributes ? JSON.stringify(data.attributes) : null,
        data.status ?? "active",
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, variantId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      name: "name",
      sku: "sku",
      price: "price",
      currency: "currency",
      attributes: "attributes_json",
      status: "status",
    };

    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        if (key === "attributes") {
          values.push(data[key] ? JSON.stringify(data[key]) : null);
        } else {
          values.push(data[key] as string | number | null);
        }
      }
    }

    if (fields.length === 0) return this.findById(tenantId, variantId);

    values.push(tenantId, variantId);
    await execute(
      `UPDATE product_variants SET ${fields.join(", ")}
       WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId, variantId);
  }

  async getInventory(tenantId: string, variantId: string): Promise<Inventory | null> {
    const rows = await query<InventoryRow[]>(
      `SELECT * FROM inventory WHERE tenant_id = ? AND variant_id = ? LIMIT 1`,
      [tenantId, variantId]
    );
    return rows[0] ? mapInventory(rows[0]) : null;
  }

  async createInventory(tenantId: string, data: {
    id: string;
    variantId: string;
    quantity?: number;
    trackInventory?: boolean;
    lowStockThreshold?: number;
  }) {
    await execute(
      `INSERT INTO inventory
        (id, tenant_id, variant_id, quantity, reserved_quantity, low_stock_threshold, track_inventory)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
      [
        data.id,
        tenantId,
        data.variantId,
        data.quantity ?? 0,
        data.lowStockThreshold ?? null,
        data.trackInventory ?? true,
      ]
    );
    return this.getInventory(tenantId, data.variantId);
  }

  async updateInventory(tenantId: string, variantId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      quantity: "quantity",
      reservedQuantity: "reserved_quantity",
      lowStockThreshold: "low_stock_threshold",
      trackInventory: "track_inventory",
    };

    const fields: string[] = [];
    const values: (string | number | boolean | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(data[key] as string | number | boolean | null);
      }
    }

    if (fields.length === 0) return this.getInventory(tenantId, variantId);

    values.push(tenantId, variantId);
    await execute(
      `UPDATE inventory SET ${fields.join(", ")} WHERE tenant_id = ? AND variant_id = ?`,
      values
    );
    return this.getInventory(tenantId, variantId);
  }

  async adjustInventory(tenantId: string, variantId: string, adjustment: number) {
    await execute(
      `UPDATE inventory
       SET quantity = GREATEST(0, quantity + ?)
       WHERE tenant_id = ? AND variant_id = ?`,
      [adjustment, tenantId, variantId]
    );
    return this.getInventory(tenantId, variantId);
  }

  async reserveStock(tenantId: string, variantId: string, quantity: number) {
    await execute(
      `UPDATE inventory
       SET reserved_quantity = reserved_quantity + ?
       WHERE tenant_id = ? AND variant_id = ?`,
      [quantity, tenantId, variantId]
    );
  }

  async releaseStock(tenantId: string, variantId: string, quantity: number) {
    await execute(
      `UPDATE inventory
       SET reserved_quantity = GREATEST(0, reserved_quantity - ?)
       WHERE tenant_id = ? AND variant_id = ?`,
      [quantity, tenantId, variantId]
    );
  }
}
