import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { ProductCategory } from "@ai-business-saas/shared-types";

interface CategoryRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

function mapCategory(row: CategoryRow): ProductCategory {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    parentId: row.parent_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class CategoryRepository {
  async findById(tenantId: string, categoryId: string): Promise<ProductCategory | null> {
    const rows = await query<CategoryRow[]>(
      `SELECT * FROM product_categories
       WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, categoryId]
    );
    return rows[0] ? mapCategory(rows[0]) : null;
  }

  async findBySlug(tenantId: string, slug: string): Promise<ProductCategory | null> {
    const rows = await query<CategoryRow[]>(
      `SELECT * FROM product_categories
       WHERE tenant_id = ? AND slug = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, slug]
    );
    return rows[0] ? mapCategory(rows[0]) : null;
  }

  async list(tenantId: string, parentId?: string | null): Promise<ProductCategory[]> {
    const conditions = ["tenant_id = ?", "deleted_at IS NULL"];
    const params: (string | null)[] = [tenantId];

    if (parentId === null) {
      conditions.push("parent_id IS NULL");
    } else if (parentId) {
      conditions.push("parent_id = ?");
      params.push(parentId);
    }

    const rows = await query<CategoryRow[]>(
      `SELECT * FROM product_categories
       WHERE ${conditions.join(" AND ")}
       ORDER BY sort_order ASC, name ASC`,
      params
    );
    return rows.map(mapCategory);
  }

  async create(tenantId: string, data: {
    id: string;
    name: string;
    slug: string;
    description?: string;
    parentId?: string;
    sortOrder?: number;
  }) {
    await execute(
      `INSERT INTO product_categories
        (id, tenant_id, parent_id, name, slug, description, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.parentId ?? null,
        data.name,
        data.slug,
        data.description ?? null,
        data.sortOrder ?? 0,
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, categoryId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      name: "name",
      description: "description",
      parentId: "parent_id",
      sortOrder: "sort_order",
    };

    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(data[key] as string | number | null);
      }
    }

    if (fields.length === 0) return this.findById(tenantId, categoryId);

    values.push(tenantId, categoryId);
    await execute(
      `UPDATE product_categories SET ${fields.join(", ")}
       WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId, categoryId);
  }
}
