import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { Customer, CustomerIdentity, ChannelType } from "@ai-business-saas/shared-types";

interface CustomerRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  status: Customer["status"];
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

interface IdentityRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  customer_id: string;
  channel: ChannelType;
  external_id: string;
  display_name: string | null;
  created_at: Date;
  updated_at: Date;
}

function mapCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapIdentity(row: IdentityRow): CustomerIdentity {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    customerId: row.customer_id,
    channel: row.channel,
    externalId: row.external_id,
    displayName: row.display_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class CustomerRepository {
  async findById(tenantId: string, customerId: string): Promise<Customer | null> {
    const rows = await query<CustomerRow[]>(
      `SELECT * FROM customers WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, customerId]
    );
    return rows[0] ? mapCustomer(rows[0]) : null;
  }

  async search(tenantId: string, opts: {
    q?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?", "deleted_at IS NULL"];
    const params: (string | number)[] = [tenantId];

    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }

    if (opts.q) {
      conditions.push(`(
        first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR phone LIKE ?
      )`);
      const term = `%${opts.q}%`;
      params.push(term, term, term, term);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM customers WHERE ${where}`, params),
      query<CustomerRow[]>(
        `SELECT * FROM customers WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return {
      items: rows.map(mapCustomer),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async create(tenantId: string, data: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    notes?: string;
  }) {
    await execute(
      `INSERT INTO customers (id, tenant_id, first_name, last_name, email, phone, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        tenantId,
        data.firstName ?? null,
        data.lastName ?? null,
        data.email ?? null,
        data.phone ?? null,
        data.notes ?? null,
      ]
    );
    return this.findById(tenantId, data.id);
  }

  async update(tenantId: string, customerId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      firstName: "first_name",
      lastName: "last_name",
      email: "email",
      phone: "phone",
      status: "status",
      notes: "notes",
    };

    const fields: string[] = [];
    const values: (string | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push(data[key] as string | null);
      }
    }

    if (fields.length === 0) return this.findById(tenantId, customerId);

    values.push(tenantId, customerId);
    await execute(
      `UPDATE customers SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId, customerId);
  }

  async addIdentity(tenantId: string, data: {
    id: string;
    customerId: string;
    channel: ChannelType;
    externalId: string;
    displayName?: string;
  }) {
    await execute(
      `INSERT INTO customer_identities (id, tenant_id, customer_id, channel, external_id, display_name)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [data.id, tenantId, data.customerId, data.channel, data.externalId, data.displayName ?? null]
    );
  }

  async getIdentities(tenantId: string, customerId: string): Promise<CustomerIdentity[]> {
    const rows = await query<IdentityRow[]>(
      `SELECT * FROM customer_identities WHERE tenant_id = ? AND customer_id = ?`,
      [tenantId, customerId]
    );
    return rows.map(mapIdentity);
  }

  async findByIdentity(tenantId: string, channel: ChannelType, externalId: string) {
    const rows = await query<CustomerRow[]>(
      `SELECT c.* FROM customers c
       INNER JOIN customer_identities ci ON ci.customer_id = c.id
       WHERE ci.tenant_id = ? AND ci.channel = ? AND ci.external_id = ? AND c.deleted_at IS NULL
       LIMIT 1`,
      [tenantId, channel, externalId]
    );
    return rows[0] ? mapCustomer(rows[0]) : null;
  }
}
