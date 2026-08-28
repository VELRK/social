import { randomUUID } from "node:crypto";
import { createExternalConnector } from "@ai-business-saas/connector-core";
import type {
  CreateIntegrationInput,
  UpdateIntegrationInput,
  UpdateCommerceSettingsInput,
} from "@ai-business-saas/validation";
import { IntegrationRepository } from "./repository.js";
import { AppError } from "../../shared/utils.js";

const repo = new IntegrationRepository();

export class IntegrationService {
  async list(tenantId: string) {
    return repo.list(tenantId);
  }

  async get(tenantId: string, integrationId: string) {
    const integration = await repo.findById(tenantId, integrationId);
    if (!integration) throw new AppError("NOT_FOUND", "Integration not found", 404);
    return integration;
  }

  async create(tenantId: string, input: CreateIntegrationInput) {
    const id = randomUUID();
    const integration = await repo.create({
      id,
      tenantId,
      provider: input.provider,
      name: input.name,
      config: input.config,
      credentials: input.credentials,
      status: "inactive",
    });
    if (!integration) throw new AppError("CREATE_FAILED", "Failed to create integration", 500);
    return integration;
  }

  async update(tenantId: string, integrationId: string, input: UpdateIntegrationInput) {
    const existing = await repo.findById(tenantId, integrationId);
    if (!existing) throw new AppError("NOT_FOUND", "Integration not found", 404);
    const updated = await repo.update(tenantId, integrationId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Integration not found", 404);
    return updated;
  }

  async test(tenantId: string, integrationId: string) {
    const integration = await this.get(tenantId, integrationId);
    const credentials = await repo.getCredentials(tenantId, integrationId);

    if (!credentials) {
      throw new AppError("BAD_REQUEST", "No credentials configured", 400);
    }

    const connector = createExternalConnector(integration.provider, credentials, integration.config);
    const result = await connector.testConnection();

    if (result.ok) {
      await repo.update(tenantId, integrationId, { status: "active", lastError: null });
      await repo.markSynced(tenantId, integrationId);
    } else {
      await repo.update(tenantId, integrationId, { status: "error", lastError: result.message });
    }

    return result;
  }

  async getCommerceSettings(tenantId: string) {
    return repo.getCommerceSettings(tenantId);
  }

  async updateCommerceSettings(tenantId: string, input: UpdateCommerceSettingsInput) {
    if (input.commerceMode === "connected" && input.activeIntegrationId) {
      const integration = await repo.findById(tenantId, input.activeIntegrationId);
      if (!integration) throw new AppError("NOT_FOUND", "Integration not found", 404);
    }

    if (input.commerceMode === "connected" && input.activeIntegrationId === null) {
      throw new AppError("BAD_REQUEST", "activeIntegrationId is required for connected mode", 400);
    }

    return repo.updateCommerceSettings(tenantId, {
      commerceMode: input.commerceMode,
      activeIntegrationId: input.activeIntegrationId,
    });
  }
}
