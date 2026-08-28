import type { RowDataPacket, PoolConnection } from "@ai-business-saas/database";
import { query, execute, withTransaction } from "@ai-business-saas/database";
import type { Tenant, User, Role, Permission } from "@ai-business-saas/shared-types";

interface TenantRow extends RowDataPacket {
  id: string;
  name: string;
  slug: string;
  status: Tenant["status"];
  created_at: Date;
  updated_at: Date;
}

interface UserRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  status: User["status"];
  created_at: Date;
  updated_at: Date;
}

interface RoleRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  is_system: boolean;
  created_at: Date;
  updated_at: Date;
}

interface PermissionRow extends RowDataPacket {
  id: string;
  code: string;
  description: string | null;
}

function mapTenant(row: TenantRow): Tenant {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapUser(row: UserRow): User & { passwordHash: string } {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    email: row.email,
    passwordHash: row.password_hash,
    firstName: row.first_name,
    lastName: row.last_name,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRole(row: RoleRow): Role {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    description: row.description,
    isSystem: Boolean(row.is_system),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class AuthRepository {
  async findUserByEmail(tenantId: string, email: string) {
    const rows = await query<UserRow[]>(
      `SELECT * FROM tenant_users
       WHERE tenant_id = ? AND email = ? AND deleted_at IS NULL
       LIMIT 1`,
      [tenantId, email]
    );
    return rows[0] ? mapUser(rows[0]) : null;
  }

  async findUserByEmailGlobal(email: string) {
    const rows = await query<UserRow[]>(
      `SELECT * FROM tenant_users
       WHERE email = ? AND deleted_at IS NULL
       LIMIT 1`,
      [email]
    );
    return rows[0] ? mapUser(rows[0]) : null;
  }

  async getUserRoles(userId: string): Promise<string[]> {
    const rows = await query<RowDataPacket[]>(
      `SELECT r.name FROM roles r
       INNER JOIN user_roles ur ON ur.role_id = r.id
       WHERE ur.user_id = ? AND r.deleted_at IS NULL`,
      [userId]
    );
    return rows.map((r) => r.name as string);
  }

  async getUserPermissions(userId: string): Promise<string[]> {
    const rows = await query<RowDataPacket[]>(
      `SELECT DISTINCT p.code FROM permissions p
       INNER JOIN role_permissions rp ON rp.permission_id = p.id
       INNER JOIN user_roles ur ON ur.role_id = rp.role_id
       WHERE ur.user_id = ?`,
      [userId]
    );
    return rows.map((r) => r.code as string);
  }
}

export class TenantRepository {
  async findBySlug(slug: string): Promise<Tenant | null> {
    const rows = await query<TenantRow[]>(
      `SELECT * FROM tenants WHERE slug = ? AND deleted_at IS NULL LIMIT 1`,
      [slug]
    );
    return rows[0] ? mapTenant(rows[0]) : null;
  }

  async findById(id: string): Promise<Tenant | null> {
    const rows = await query<TenantRow[]>(
      `SELECT * FROM tenants WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    return rows[0] ? mapTenant(rows[0]) : null;
  }

  async create(
    data: { id: string; name: string; slug: string },
    conn?: PoolConnection
  ): Promise<Tenant> {
    const sql = `INSERT INTO tenants (id, name, slug, status) VALUES (?, ?, ?, 'active')`;
    if (conn) {
      await conn.execute(sql, [data.id, data.name, data.slug]);
    } else {
      await execute(sql, [data.id, data.name, data.slug]);
    }
    const tenant = await this.findById(data.id);
    if (!tenant) throw new Error("Failed to create tenant");
    return tenant;
  }

  async update(tenantId: string, data: { name?: string; status?: Tenant["status"] }) {
    const fields: string[] = [];
    const values: (string | Tenant["status"])[] = [];

    if (data.name !== undefined) {
      fields.push("name = ?");
      values.push(data.name);
    }
    if (data.status !== undefined) {
      fields.push("status = ?");
      values.push(data.status);
    }

    if (fields.length === 0) return this.findById(tenantId);

    values.push(tenantId);
    await execute(
      `UPDATE tenants SET ${fields.join(", ")} WHERE id = ? AND deleted_at IS NULL`,
      values
    );
    return this.findById(tenantId);
  }

  async createBusinessProfile(
    data: {
      id: string;
      tenantId: string;
      businessType: string;
      displayName: string;
    },
    conn?: PoolConnection
  ) {
    const sql = `INSERT INTO business_profiles (id, tenant_id, business_type, display_name)
                 VALUES (?, ?, ?, ?)`;
    const params = [data.id, data.tenantId, data.businessType, data.displayName];
    if (conn) {
      await conn.execute(sql, params);
    } else {
      await execute(sql, params);
    }
  }

  async setCapabilities(
    tenantId: string,
    capabilities: string[],
    conn?: PoolConnection
  ) {
    for (const capability of capabilities) {
      const id = crypto.randomUUID();
      const sql = `INSERT INTO business_capabilities (id, tenant_id, capability, enabled)
                   VALUES (?, ?, ?, TRUE)
                   ON DUPLICATE KEY UPDATE enabled = TRUE`;
      const params = [id, tenantId, capability];
      if (conn) {
        await conn.execute(sql, params);
      } else {
        await execute(sql, params);
      }
    }
  }

  async getCapabilities(tenantId: string): Promise<string[]> {
    const rows = await query<RowDataPacket[]>(
      `SELECT capability FROM business_capabilities
       WHERE tenant_id = ? AND enabled = TRUE`,
      [tenantId]
    );
    return rows.map((r) => r.capability as string);
  }
}

export class UserRepository {
  async findById(tenantId: string, userId: string) {
    const rows = await query<UserRow[]>(
      `SELECT * FROM tenant_users
       WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, userId]
    );
    if (!rows[0]) return null;
    const { passwordHash: _, ...user } = mapUser(rows[0]);
    return user;
  }

  async list(tenantId: string, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const [countRows, userRows] = await Promise.all([
      query<RowDataPacket[]>(
        `SELECT COUNT(*) as total FROM tenant_users
         WHERE tenant_id = ? AND deleted_at IS NULL`,
        [tenantId]
      ),
      query<UserRow[]>(
        `SELECT id, tenant_id, email, first_name, last_name, status, created_at, updated_at
         FROM tenant_users
         WHERE tenant_id = ? AND deleted_at IS NULL
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`,
        [tenantId, limit, offset]
      ),
    ]);

    const total = Number(countRows[0]?.total ?? 0);
    const items = userRows.map((row) => ({
      id: row.id,
      tenantId: row.tenant_id,
      email: row.email,
      firstName: row.first_name,
      lastName: row.last_name,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    return { items, total };
  }

  async create(
    data: {
      id: string;
      tenantId: string;
      email: string;
      passwordHash: string;
      firstName: string;
      lastName: string;
    },
    conn?: PoolConnection
  ) {
    const sql = `INSERT INTO tenant_users
      (id, tenant_id, email, password_hash, first_name, last_name, status)
      VALUES (?, ?, ?, ?, ?, ?, 'active')`;
    const params = [
      data.id,
      data.tenantId,
      data.email,
      data.passwordHash,
      data.firstName,
      data.lastName,
    ];
    if (conn) {
      await conn.execute(sql, params);
    } else {
      await execute(sql, params);
    }
    return this.findById(data.tenantId, data.id);
  }

  async assignRoles(userId: string, roleIds: string[], conn?: PoolConnection) {
    for (const roleId of roleIds) {
      const sql = `INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)`;
      if (conn) {
        await conn.execute(sql, [userId, roleId]);
      } else {
        await execute(sql, [userId, roleId]);
      }
    }
  }

  async replaceRoles(userId: string, roleIds: string[]) {
    await withTransaction(async (conn) => {
      await conn.execute(`DELETE FROM user_roles WHERE user_id = ?`, [userId]);
      await this.assignRoles(userId, roleIds, conn);
    });
  }
}

export class RoleRepository {
  async list(tenantId: string): Promise<Role[]> {
    const rows = await query<RoleRow[]>(
      `SELECT * FROM roles WHERE tenant_id = ? AND deleted_at IS NULL ORDER BY name`,
      [tenantId]
    );
    return rows.map(mapRole);
  }

  async findById(tenantId: string, roleId: string): Promise<Role | null> {
    const rows = await query<RoleRow[]>(
      `SELECT * FROM roles WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
      [tenantId, roleId]
    );
    return rows[0] ? mapRole(rows[0]) : null;
  }

  async create(
    data: { id: string; tenantId: string; name: string; description?: string; isSystem?: boolean },
    conn?: PoolConnection
  ): Promise<Role> {
    const sql = `INSERT INTO roles (id, tenant_id, name, description, is_system)
                 VALUES (?, ?, ?, ?, ?)`;
    const params = [
      data.id,
      data.tenantId,
      data.name,
      data.description ?? null,
      data.isSystem ?? false,
    ];
    if (conn) {
      await conn.execute(sql, params);
    } else {
      await execute(sql, params);
    }
    const role = await this.findById(data.tenantId, data.id);
    if (!role) throw new Error("Failed to create role");
    return role;
  }

  async assignPermissions(roleId: string, permissionIds: string[], conn?: PoolConnection) {
    for (const permissionId of permissionIds) {
      const sql = `INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)`;
      if (conn) {
        await conn.execute(sql, [roleId, permissionId]);
      } else {
        await execute(sql, [roleId, permissionId]);
      }
    }
  }

  async createOwnerRole(tenantId: string, conn?: PoolConnection): Promise<Role> {
    const roleId = crypto.randomUUID();
    const role = await this.create(
      {
        id: roleId,
        tenantId,
        name: "Owner",
        description: "Full access to all tenant resources",
        isSystem: true,
      },
      conn
    );

    const permissions = await query<PermissionRow[]>(`SELECT id FROM permissions`);
    await this.assignPermissions(
      roleId,
      permissions.map((p) => p.id),
      conn
    );

    return role;
  }

  async listPermissions(): Promise<Permission[]> {
    const rows = await query<(PermissionRow & RowDataPacket)[]>(
      `SELECT * FROM permissions ORDER BY code`
    );
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      description: r.description,
      createdAt: new Date(),
    }));
  }
}
