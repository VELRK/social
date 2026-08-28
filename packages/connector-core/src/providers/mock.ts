import type {
  CommerceConnector,
  ConnectorConfig,
  ConnectorCredentials,
  ConnectorTestResult,
  IntegrationProvider,
  ProductSearchInput,
} from "../types.js";

const MOCK_PRODUCTS = [
  { id: "ext-prod-1", name: "Classic Cotton Tee", price: 799, currency: "INR", inStock: true, sku: "TEE-001" },
  { id: "ext-prod-2", name: "Denim Jacket", price: 2499, currency: "INR", inStock: true, sku: "JKT-002" },
  { id: "ext-prod-3", name: "Running Shoes", price: 3999, currency: "INR", inStock: false, sku: "SHO-003" },
];

function createMockConnector(provider: IntegrationProvider): CommerceConnector {
  return {
    provider,
    async searchProducts(_tenantId, input: ProductSearchInput) {
      const q = input.q?.toLowerCase() ?? "";
      const items = MOCK_PRODUCTS.filter(
        (p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
      );
      return {
        provider,
        items,
        meta: { page: input.page ?? 1, limit: input.limit ?? 10, total: items.length },
      };
    },
    async getProduct(_tenantId, productId: string) {
      const product = MOCK_PRODUCTS.find((p) => p.id === productId);
      if (!product) throw new Error(`External product not found: ${productId}`);
      return { provider, ...product };
    },
    async checkStock(_tenantId, variantId: string) {
      const product = MOCK_PRODUCTS.find((p) => p.id === variantId || p.sku === variantId);
      return {
        provider,
        variantId,
        inStock: product?.inStock ?? false,
        quantity: product?.inStock ? 12 : 0,
        available: product?.inStock ? 10 : 0,
      };
    },
    async getOrder(_tenantId, orderId: string) {
      return {
        provider,
        orderId,
        orderNumber: `EXT-${orderId.slice(0, 8).toUpperCase()}`,
        status: "processing",
        paymentStatus: "paid",
        total: 3298,
        currency: "INR",
        items: [{ name: "Classic Cotton Tee", quantity: 2, lineTotal: 1598 }],
      };
    },
    async testConnection(): Promise<ConnectorTestResult> {
      return { ok: true, message: `${provider} mock connection successful`, provider };
    },
  };
}

export function createExternalConnector(
  provider: IntegrationProvider,
  _credentials: ConnectorCredentials,
  _config: ConnectorConfig | null
): CommerceConnector {
  switch (provider) {
    case "shopify":
    case "woocommerce":
    case "external_crm":
    case "gym_software":
    case "custom_api":
      return createMockConnector(provider);
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}
