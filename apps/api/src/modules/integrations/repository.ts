import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type {
  Integration,
  IntegrationProvider,
  IntegrationStatus,
  IntegrationConfig,
  CommerceMode,
  CommerceSettings,
} from "@ai-business-saas/shared-types";

interface IntegrationRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  provider: IntegrationProvider;
  name: string;
  status: IntegrationStatus;
  config: string | IntegrationConfig | null;
  credentials: string | Record<string, string> | null;
  last_synced_at: Date | null;
  last_error: string | null;
  created_at: Date;
  updated_at: Date;
}

interface CommerceRow extends RowDataPacket {
  commerce_mode: CommerceMode;
  active_integration_id: string | null;
}

function parseJson<T>(value: string | T | null): T | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapIntegration(row: IntegrationRow): Integration {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    provider: row.provider,
    name: row.name,
    status: row.status,
    config: parseJson(row.config),
    hasCredentials: Boolean(row.credentials),
    lastSyncedAt: row.last_synced_at,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class IntegrationRepository {
  async list(tenantId: string) {
    const rows = await query<IntegrationRow[]>(
      `SELECT * FROM integrations WHERE tenant_id = ? ORDER BY created_at DESC`,
      [tenantId]
    );
    return rows.map(mapIntegration);
  }

  async findById(tenantId: string, integrationId: string): Promise<Integration | null> {
    const rows = await query<IntegrationRow[]>(
      `SELECT * FROM integrations WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, integrationId]
    );
    return rows[0] ? mapIntegration(rows[0]) : null;
  }

  async getCredentials(tenantId: string, integrationId: string) {
    const rows = await query<RowDataPacket[]>(
      `SELECT credentials FROM integrations WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, integrationId]
    );
    return parseJson<Record<string, string>>(rows[0]?.credentials ?? null);
  }

  async create(data: {
    id: string;
    tenantId: string;
    provider: IntegrationProvider;
    name: string;
    config?: IntegrationConfig;
    credentials?: Record<string, string>;
    status?: IntegrationStatus;
  }) {
    await execute(
      `INSERT INTO integrations (id, tenant_id, provider, name, status, config, credentials)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.provider,
        data.name,
        data.status ?? "inactive",
        data.config ? JSON.stringify(data.config) : null,
        data.credentials ? JSON.stringify(data.credentials) : null,
      ]
    );
    return this.findById(data.tenantId, data.id);
  }

  async update(tenantId: string, integrationId: string, data: Record<string, unknown>) {
    const fieldMap: Record<string, string> = {
      name: "name",
      status: "status",
      config: "config",
      credentials: "credentials",
      lastError: "last_error",
    };

    const fields: string[] = [];
    const values: (string | null)[] = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        if (key === "config" || key === "credentials") {
          values.push(data[key] ? JSON.stringify(data[key]) : null);
        } else {
          values.push(data[key] as string | null);
        }
      }
    }

    if (fields.length === 0) return this.findById(tenantId, integrationId);

    values.push(tenantId, integrationId);
    await execute(
      `UPDATE integrations SET ${fields.join(", ")} WHERE tenant_id = ? AND id = ?`,
      values
    );
    return this.findById(tenantId, integrationId);
  }

  async markSynced(tenantId: string, integrationId: string) {
    await execute(
      `UPDATE integrations SET last_synced_at = NOW(), last_error = NULL WHERE tenant_id = ? AND id = ?`,
      [tenantId, integrationId]
    );
  }

  async getCommerceSettings(tenantId: string): Promise<CommerceSettings> {
    const rows = await query<CommerceRow[]>(
      `SELECT commerce_mode, active_integration_id FROM business_profiles WHERE tenant_id = ? LIMIT 1`,
      [tenantId]
    );
    const row = rows[0];
    const commerceMode = row?.commerce_mode ?? "native";
    const activeIntegrationId = row?.active_integration_id ?? null;
    const activeIntegration = activeIntegrationId
      ? await this.findById(tenantId, activeIntegrationId)
      : null;

    return { commerceMode, activeIntegrationId, activeIntegration };
  }

  async updateCommerceSettings(
    tenantId: string,
    data: { commerceMode?: CommerceMode; activeIntegrationId?: string | null }
  ) {
    const fields: string[] = [];
    const values: (string | null)[] = [];

    if (data.commerceMode !== undefined) {
      fields.push("commerce_mode = ?");
      values.push(data.commerceMode);
    }
    if (data.activeIntegrationId !== undefined) {
      fields.push("active_integration_id = ?");
      values.push(data.activeIntegrationId);
    }

    if (fields.length > 0) {
      values.push(tenantId);
      await execute(
        `UPDATE business_profiles SET ${fields.join(", ")} WHERE tenant_id = ?`,
        values
      );
    }

    return this.getCommerceSettings(tenantId);
  }
}
