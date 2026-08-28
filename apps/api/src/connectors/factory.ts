import { createExternalConnector } from "@ai-business-saas/connector-core";
import type { CommerceConnector } from "@ai-business-saas/connector-core";
import { IntegrationRepository } from "../modules/integrations/repository.js";
import { nativeConnector } from "./native.connector.js";
import { AppError } from "../shared/utils.js";

const repo = new IntegrationRepository();

export class ConnectorFactory {
  async getConnector(tenantId: string): Promise<CommerceConnector> {
    const settings = await repo.getCommerceSettings(tenantId);

    if (settings.commerceMode === "native" || !settings.activeIntegrationId) {
      return nativeConnector;
    }

    const integration = await repo.findById(tenantId, settings.activeIntegrationId);
    if (!integration || integration.status !== "active") {
      return nativeConnector;
    }

    const credentials = await repo.getCredentials(tenantId, integration.id);
    if (!credentials) {
      throw new AppError("BAD_REQUEST", "Integration has no credentials configured", 400);
    }

    return createExternalConnector(integration.provider, credentials, integration.config);
  }

  async getCommerceSettings(tenantId: string) {
    return repo.getCommerceSettings(tenantId);
  }
}

export const connectorFactory = new ConnectorFactory();
