import { Router } from "express";
import { authRoutes, tenantRoutes, userRoutes, roleRoutes } from "../modules/auth/routes.js";
import { customerRoutes } from "../modules/customers/routes.js";
import { leadRoutes } from "../modules/leads/routes.js";
import { conversationRoutes } from "../modules/conversations/routes.js";
import { taskRoutes } from "../modules/tasks/routes.js";
import { followupRoutes } from "../modules/followups/routes.js";
import { categoryRoutes } from "../modules/categories/routes.js";
import { productRoutes } from "../modules/products/routes.js";
import { variantRoutes } from "../modules/variants/routes.js";
import { cartRoutes } from "../modules/carts/routes.js";
import { orderRoutes } from "../modules/orders/routes.js";
import { paymentRoutes } from "../modules/payments/routes.js";
import { paymentWebhookRoutes } from "../modules/payments/webhook-routes.js";
import { invoiceRoutes } from "../modules/invoices/routes.js";
import { shipmentRoutes } from "../modules/shipments/routes.js";
import { jobRoutes } from "../modules/jobs/routes.js";
import { aiRoutes } from "../modules/ai/routes.js";
import { mcpRoutes } from "../modules/mcp/routes.js";
import { channelRoutes } from "../modules/channels/routes.js";
import { channelWebhookRoutes } from "../modules/channels/webhook-routes.js";
import { channelWidgetRoutes } from "../modules/channels/widget-routes.js";
import { workflowRoutes } from "../modules/workflows/routes.js";
import { integrationRoutes } from "../modules/integrations/routes.js";
import { campaignRoutes } from "../modules/campaigns/routes.js";

export function createRoutes(): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({ success: true, data: { status: "ok", version: "0.3.0" } });
  });

  router.use("/auth", authRoutes);
  router.use("/tenants", tenantRoutes);
  router.use("/users", userRoutes);
  router.use("/roles", roleRoutes);

  // CRM (Phase 2)
  router.use("/customers", customerRoutes);
  router.use("/leads", leadRoutes);
  router.use("/conversations", conversationRoutes);
  router.use("/tasks", taskRoutes);
  router.use("/followups", followupRoutes);

  // Commerce (Phase 3.2–3.5)
  router.use("/categories", categoryRoutes);
  router.use("/products", productRoutes);
  router.use("/variants", variantRoutes);
  router.use("/carts", cartRoutes);
  router.use("/orders", orderRoutes);
  router.use("/payments", paymentRoutes);

  // Payment webhooks (no auth — signature verified)
  router.use("/webhooks/payments", paymentWebhookRoutes);

  // Invoice + Shipping (Phase 5)
  router.use("/invoices", invoiceRoutes);
  router.use("/shipments", shipmentRoutes);
  router.use("/jobs", jobRoutes);
  router.use("/ai", aiRoutes);
  router.use("/mcp", mcpRoutes);
  router.use("/channels", channelRoutes);

  // Channel webhooks (signature verified per account)
  router.use("/webhooks/channels", channelWebhookRoutes);

  // Public website chat widget (widget key auth)
  router.use("/channels/widget", channelWidgetRoutes);
  router.use("/workflows", workflowRoutes);
  router.use("/integrations", integrationRoutes);
  router.use("/campaigns", campaignRoutes);

  return router;
}
