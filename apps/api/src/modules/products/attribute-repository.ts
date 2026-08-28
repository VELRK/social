import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { ProductAttribute } from "@ai-business-saas/shared-types";

interface AttributeRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  product_id: string;
  name: string;
  values_json: string | string[];
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

function mapAttribute(row: AttributeRow): ProductAttribute {
  const values =
    typeof row.values_json === "string"
      ? (JSON.parse(row.values_json) as string[])
      : row.values_json;

  return {
    id: row.id,
    tenantId: row.tenant_id,
    productId: row.product_id,
    name: row.name,
    values,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class ProductAttributeRepository {
  async findByProductId(tenantId: string, productId: string): Promise<ProductAttribute[]> {
    const rows = await query<AttributeRow[]>(
      `SELECT * FROM product_attributes
       WHERE tenant_id = ? AND product_id = ?
       ORDER BY sort_order ASC, created_at ASC`,
      [tenantId, productId]
    );
    return rows.map(mapAttribute);
  }

  async findById(tenantId: string, attributeId: string): Promise<ProductAttribute | null> {
    const rows = await query<AttributeRow[]>(
      `SELECT * FROM product_attributes WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, attributeId]
    );
    return rows[0] ? mapAttribute(rows[0]) : null;
  }

  async create(tenantId: string, data: {
    id: string;
    productId: string;
    name: string;
    values: string[];
    sortOrder?: number;
  }) {
    await execute(
      `INSERT INTO product_attributes (id, tenant_id, product_id, name, values_json, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.productId,
        data.name,
        JSON.stringify(data.values),
        data.sortOrder ?? 0,
      ]
    );
    return this.findById(tenantId, data.id);
  }
}
