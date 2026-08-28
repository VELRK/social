import type { CommerceConnector } from "@ai-business-saas/connector-core";
import { ProductService } from "../modules/products/service.js";
import { VariantService } from "../modules/variants/service.js";
import { OrderService } from "../modules/orders/service.js";

const products = new ProductService();
const variants = new VariantService();
const orders = new OrderService();

export const nativeConnector: CommerceConnector = {
  provider: "native",
  async searchProducts(tenantId, input) {
    return products.list(tenantId, {
      q: input.q,
      page: input.page ?? 1,
      limit: input.limit ?? 10,
    });
  },
  async getProduct(tenantId, productId) {
    return products.get(tenantId, productId);
  },
  async checkStock(tenantId, variantId) {
    return variants.checkStock(tenantId, variantId);
  },
  async getOrder(tenantId, orderId) {
    return orders.get(tenantId, orderId);
  },
  async testConnection() {
    return { ok: true, message: "Native MySQL commerce mode active", provider: "native" };
  },
};
