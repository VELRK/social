import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { Product, OfferingType } from "@ai-business-saas/shared-types";

interface ProductRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  offering_type: OfferingType;
  base_price: string;
  currency: string;
  status: Product["status"];
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

function mapProduct(row: ProductRow): Product {
  let metadata: Record<string, unknown> | null = null;
  if (row.metadata) {
    metadata =
      typeof row.metadata === "string"
        ? (JSON.parse(row.metadata) as Record<string, unknown>)
        : row.metadata;
  }

  return {
    id: row.id,
    tenantId: row.tenant_id,
    categoryId: row.category_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    offeringType: row.offering_type,
    basePrice: Number(row.base_price),
    currency: row.currency,
    status: row.status,
    metadata,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class ProductRepository {
  async findById(tenantId: string, productId: string): Promise<Product | null> {
    const rows = await query<ProductRow[]>(
      `SELECT * FROM products WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, productId]
    );
    return rows[0] ? mapProduct(rows[0]) : null;
  }

  async findBySlug(tenantId: string, slug: string): Promise<Product | null> {
    const rows = await query<ProductRow[]>(
      `SELECT * FROM products WHERE tenant_id = ? AND slug = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, slug]
    );
    return rows[0] ? mapProduct(rows[0]) : null;
  }

  async search(tenantId: string, opts: {
    q?: string;
    categoryId?: string;
    offeringType?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?", "deleted_at IS NULL"];
    const params: (string | number)[] = [tenantId];

    if (opts.categoryId) {
      conditions.push("category_id = ?");
      params.push(opts.categoryId);
    }
    if (opts.offeringType) {
      conditions.push("offering_type = ?");
      params.push(opts.offeringType);
    }
    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }
    if (opts.q) {
      conditions.push("(name LIKE ? OR description LIKE ? OR slug LIKE ?)");
      const term = `%${opts.q}%`;
      params.push(term, term, term);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM products WHERE ${where}`, params),
      query<ProductRow[]>(
        `SELECT * FROM products WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return {
      items: rows.map(mapProduct),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async create(tenantId: string, data: {
    id: string;
    name: string;
    slug: string;
    description?: string;
    categoryId?: string;
    offeringType?: OfferingType;
    basePrice?: number;
    currency?: string;
    status?: Product["status"];
    metadata?: Record<string, unknown>;
  }) {
    await execute(
      `INSERT INTO products
        (id, tenant_id, category_id, name, slug, description, offering_type, base_price, currency, status, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.categoryId ?? null,
        data.name,
        data.slug,
        data.description ?? null,
        data.offeringType ?? "PRODUCT",
        data.basePrice ?? 0,
        data.currency ?? "INR",
        data.status ?? "draft",
        data.metadata ? JSON.stringify(data.metadata) : null,
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, productId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      name: "name",
      description: "description",
      categoryId: "category_id",
      offeringType: "offering_type",
      basePrice: "base_price",
      currency: "currency",
      status: "status",
      metadata: "metadata",
    };

    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        if (key === "metadata") {
          values.push(data[key] ? JSON.stringify(data[key]) : null);
        } else {
          values.push(data[key] as string | number | null);
        }
      }
    }

    if (fields.length === 0) return this.findById(tenantId, productId);

    values.push(tenantId, productId);
    await execute(
      `UPDATE products SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId, productId);
  }
}
