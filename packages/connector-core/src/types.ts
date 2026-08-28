export type IntegrationProvider =
  | "shopify"
  | "woocommerce"
  | "external_crm"
  | "gym_software"
  | "custom_api";

export type CommerceMode = "native" | "connected";

export interface ConnectorCredentials {
  apiUrl?: string;
  apiKey?: string;
  shopDomain?: string;
  storeUrl?: string;
  accessToken?: string;
  [key: string]: string | undefined;
}

export interface ConnectorConfig {
  syncProducts?: boolean;
  syncOrders?: boolean;
  syncCustomers?: boolean;
  [key: string]: unknown;
}

export interface ProductSearchInput {
  q?: string;
  page?: number;
  limit?: number;
}

export interface ConnectorTestResult {
  ok: boolean;
  message: string;
  provider: IntegrationProvider | "native";
}

export interface CommerceConnector {
  readonly provider: IntegrationProvider | "native";
  searchProducts(tenantId: string, input: ProductSearchInput): Promise<unknown>;
  getProduct(tenantId: string, productId: string): Promise<unknown>;
  checkStock(tenantId: string, variantId: string): Promise<unknown>;
  getOrder(tenantId: string, orderId: string): Promise<unknown>;
  testConnection(): Promise<ConnectorTestResult>;
}
