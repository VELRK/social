import { z } from "zod";

export const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  businessName: z.string().min(1).max(200),
  businessType: z.enum([
    "retail",
    "clothing",
    "jewellery",
    "gym",
    "real_estate",
    "restaurant",
    "education",
    "clinic",
    "services",
    "d2c",
    "other",
  ]),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  roleIds: z.array(z.string().uuid()).optional(),
});

export const updateUserSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  status: z.enum(["active", "inactive", "pending"]).optional(),
  roleIds: z.array(z.string().uuid()).optional(),
});

export const createRoleSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  permissionIds: z.array(z.string().uuid()).optional(),
});

export const updateTenantSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  status: z.enum(["active", "suspended", "pending"]).optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;

const channelEnum = z.enum([
  "whatsapp", "instagram", "facebook", "youtube", "website", "mobile", "voice",
]);

export const createCustomerSchema = z.object({
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(30).optional(),
  notes: z.string().max(5000).optional(),
  identity: z.object({
    channel: channelEnum,
    externalId: z.string().min(1).max(255),
    displayName: z.string().max(200).optional(),
  }).optional(),
});

export const updateCustomerSchema = z.object({
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(30).optional(),
  status: z.enum(["active", "inactive", "blocked"]).optional(),
  notes: z.string().max(5000).optional(),
});

export const addCustomerIdentitySchema = z.object({
  channel: channelEnum,
  externalId: z.string().min(1).max(255),
  displayName: z.string().max(200).optional(),
});

export const customerSearchSchema = paginationSchema.extend({
  q: z.string().optional(),
  status: z.enum(["active", "inactive", "blocked"]).optional(),
});

export const createLeadSchema = z.object({
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(30).optional(),
  sourceId: z.string().uuid().optional(),
  notes: z.string().max(5000).optional(),
});

export const updateLeadSchema = z.object({
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(30).optional(),
  status: z.enum(["new", "contacted", "qualified", "converted", "lost"]).optional(),
  customerId: z.string().uuid().optional(),
  notes: z.string().max(5000).optional(),
});

export const leadSearchSchema = paginationSchema.extend({
  q: z.string().optional(),
  status: z.enum(["new", "contacted", "qualified", "converted", "lost"]).optional(),
});

export const createLeadSourceSchema = z.object({
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(50),
});

export const createConversationSchema = z.object({
  customerId: z.string().uuid().optional(),
  leadId: z.string().uuid().optional(),
  channel: channelEnum,
  externalConversationId: z.string().max(255).optional(),
  assignedUserId: z.string().uuid().optional(),
});

export const updateConversationSchema = z.object({
  status: z.enum(["open", "closed", "handoff"]).optional(),
  assignedUserId: z.string().uuid().nullable().optional(),
  customerId: z.string().uuid().nullable().optional(),
});

export const conversationSearchSchema = paginationSchema.extend({
  status: z.enum(["open", "closed", "handoff"]).optional(),
  channel: channelEnum.optional(),
  customerId: z.string().uuid().optional(),
});

export const createMessageSchema = z.object({
  content: z.string().min(1).max(10000),
  senderType: z.enum(["customer", "user", "ai", "system"]).default("user"),
  direction: z.enum(["inbound", "outbound"]).default("outbound"),
  channelMessageId: z.string().max(255).optional(),
});

export const createTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  assignedUserId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  leadId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  dueAt: z.string().datetime().optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  assignedUserId: z.string().uuid().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
});

export const taskSearchSchema = paginationSchema.extend({
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]).optional(),
  assignedUserId: z.string().uuid().optional(),
});

export const createFollowupSchema = z.object({
  customerId: z.string().uuid().optional(),
  leadId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  type: z.string().max(50).optional(),
  notes: z.string().max(5000).optional(),
  scheduledAt: z.string().datetime(),
  assignedUserId: z.string().uuid().optional(),
});

export const updateFollowupSchema = z.object({
  status: z.enum(["pending", "completed", "cancelled"]).optional(),
  notes: z.string().max(5000).optional(),
  scheduledAt: z.string().datetime().optional(),
  assignedUserId: z.string().uuid().nullable().optional(),
});

export const followupSearchSchema = paginationSchema.extend({
  status: z.enum(["pending", "completed", "cancelled"]).optional(),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type CreateFollowupInput = z.infer<typeof createFollowupSchema>;
export type UpdateFollowupInput = z.infer<typeof updateFollowupSchema>;

// ── Commerce Catalog (Phase 3.1) ────────────────────────────────

const offeringTypeEnum = z.enum([
  "PRODUCT", "SERVICE", "MEMBERSHIP", "BOOKING", "PROPERTY", "COURSE", "PACKAGE",
]);

export const createCategorySchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  parentId: z.string().uuid().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  parentId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const createProductSchema = z.object({
  name: z.string().min(1).max(300),
  slug: z.string().min(1).max(300).optional(),
  description: z.string().max(10000).optional(),
  categoryId: z.string().uuid().optional(),
  offeringType: offeringTypeEnum.optional(),
  basePrice: z.number().min(0).optional(),
  currency: z.string().length(3).optional(),
  status: z.enum(["draft", "active", "archived"]).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(300).optional(),
  description: z.string().max(10000).optional(),
  categoryId: z.string().uuid().nullable().optional(),
  offeringType: offeringTypeEnum.optional(),
  basePrice: z.number().min(0).optional(),
  currency: z.string().length(3).optional(),
  status: z.enum(["draft", "active", "archived"]).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const productSearchSchema = paginationSchema.extend({
  q: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  offeringType: offeringTypeEnum.optional(),
  status: z.enum(["draft", "active", "archived"]).optional(),
});

export const createProductAttributeSchema = z.object({
  name: z.string().min(1).max(100),
  values: z.array(z.string().min(1).max(100)).min(1),
  sortOrder: z.number().int().min(0).optional(),
});

export const createVariantSchema = z.object({
  name: z.string().min(1).max(200),
  sku: z.string().max(100).optional(),
  price: z.number().min(0),
  currency: z.string().length(3).optional(),
  attributes: z.record(z.string()).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  initialQuantity: z.number().int().min(0).optional(),
  trackInventory: z.boolean().optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
});

export const updateVariantSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  sku: z.string().max(100).nullable().optional(),
  price: z.number().min(0).optional(),
  currency: z.string().length(3).optional(),
  attributes: z.record(z.string()).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const updateInventorySchema = z.object({
  quantity: z.number().int().min(0).optional(),
  reservedQuantity: z.number().int().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).nullable().optional(),
  trackInventory: z.boolean().optional(),
});

export const adjustInventorySchema = z.object({
  adjustment: z.number().int(),
  reason: z.string().max(500).optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateProductAttributeInput = z.infer<typeof createProductAttributeSchema>;
export type CreateVariantInput = z.infer<typeof createVariantSchema>;
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>;
export type UpdateInventoryInput = z.infer<typeof updateInventorySchema>;
export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;

// ── Commerce Cart (Phase 3.4) ─────────────────────────────────────

export const createCartSchema = z.object({
  customerId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  currency: z.string().length(3).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateCartSchema = z.object({
  status: z.enum(["active", "abandoned", "converted", "expired"]).optional(),
  customerId: z.string().uuid().nullable().optional(),
  conversationId: z.string().uuid().nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const cartSearchSchema = paginationSchema.extend({
  customerId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  status: z.enum(["active", "abandoned", "converted", "expired"]).optional(),
});

export const addCartItemSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).optional(),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1),
});

export type CreateCartInput = z.infer<typeof createCartSchema>;
export type UpdateCartInput = z.infer<typeof updateCartSchema>;
export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

// ── Commerce Orders (Phase 3.5) ───────────────────────────────────

const orderStatusEnum = z.enum([
  "pending_payment",
  "confirmed",
  "processing",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "payment_failed",
  "cancelled",
  "refunded",
]);

const paymentStatusEnum = z.enum(["unpaid", "partial", "paid", "refunded"]);

const orderAddressSchema = z.object({
  line1: z.string().min(1).max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(1).max(100),
  state: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  country: z.string().length(2).optional(),
});

const orderLineItemSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1),
});

export const createOrderSchema = z
  .object({
    cartId: z.string().uuid().optional(),
    customerId: z.string().uuid().optional(),
    conversationId: z.string().uuid().optional(),
    notes: z.string().max(2000).optional(),
    shippingAddress: orderAddressSchema.optional(),
    billingAddress: orderAddressSchema.optional(),
    metadata: z.record(z.unknown()).optional(),
    items: z.array(orderLineItemSchema).optional(),
  })
  .refine((data) => data.cartId || (data.items && data.items.length > 0), {
    message: "Either cartId or items is required",
  });

export const updateOrderSchema = z.object({
  status: orderStatusEnum.optional(),
  notes: z.string().max(2000).optional(),
  shippingAddress: orderAddressSchema.nullable().optional(),
  billingAddress: orderAddressSchema.nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const orderSearchSchema = paginationSchema.extend({
  customerId: z.string().uuid().optional(),
  status: orderStatusEnum.optional(),
  paymentStatus: paymentStatusEnum.optional(),
  q: z.string().optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

// ── Payments (Phase 4) ────────────────────────────────────────────

const paymentProviderEnum = z.enum(["mock", "razorpay", "stripe"]);

export const createPaymentSchema = z.object({
  orderId: z.string().uuid(),
  provider: paymentProviderEnum.optional(),
  returnUrl: z.string().url().optional(),
  idempotencyKey: z.string().min(1).max(100).optional(),
});

export const paymentSearchSchema = paginationSchema.extend({
  orderId: z.string().uuid().optional(),
  status: z.enum(["pending", "processing", "succeeded", "failed", "cancelled", "refunded"]).optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

// ── Invoices & Shipping (Phase 5) ─────────────────────────────────

export const generateInvoiceSchema = z.object({
  orderId: z.string().uuid(),
});

export const invoiceSearchSchema = paginationSchema.extend({
  orderId: z.string().uuid().optional(),
  status: z.enum(["draft", "issued", "paid", "void"]).optional(),
});

export const createShipmentSchema = z.object({
  orderId: z.string().uuid(),
  provider: z.enum(["mock", "shiprocket", "delhivery"]).optional(),
});

export const shipmentSearchSchema = paginationSchema.extend({
  orderId: z.string().uuid().optional(),
  status: z.enum([
    "pending", "label_created", "picked_up", "in_transit",
    "out_for_delivery", "delivered", "failed", "returned",
  ]).optional(),
});

export const jobSearchSchema = paginationSchema.extend({
  status: z.enum(["pending", "processing", "completed", "failed"]).optional(),
  jobType: z.enum(["invoice.generate", "shipment.create"]).optional(),
});

export type GenerateInvoiceInput = z.infer<typeof generateInvoiceSchema>;
export type CreateShipmentInput = z.infer<typeof createShipmentSchema>;

// ── AI (Phase 6) ──────────────────────────────────────────────────

const aiProviderEnum = z.enum(["mock", "openai", "gemini", "ollama"]);

export const updateAISettingsSchema = z.object({
  provider: aiProviderEnum.optional(),
  model: z.string().max(100).nullable().optional(),
  systemPrompt: z.string().max(10000).nullable().optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(100).max(8192).optional(),
});

export const createAISessionSchema = z.object({
  conversationId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  channel: z.string().max(50).optional(),
});

export const sendAIMessageSchema = z.object({
  content: z.string().min(1).max(10000),
});

export const aiSessionSearchSchema = paginationSchema.extend({
  status: z.enum(["active", "closed"]).optional(),
});

export type UpdateAISettingsInput = z.infer<typeof updateAISettingsSchema>;
export type CreateAISessionInput = z.infer<typeof createAISessionSchema>;
export type SendAIMessageInput = z.infer<typeof sendAIMessageSchema>;

// ── Channels (Phase 8) ────────────────────────────────────────────

const channelTypeEnum = z.enum([
  "whatsapp", "instagram", "facebook", "youtube", "website", "mobile", "voice",
]);

const whatsappConfigSchema = z.object({
  phoneNumberId: z.string().min(1).max(100),
  accessToken: z.string().min(1).max(500),
  verifyToken: z.string().max(200).optional(),
  appSecret: z.string().max(200).optional(),
  wabaId: z.string().max(100).optional(),
});

const metaConfigSchema = z.object({
  accessToken: z.string().max(500).optional(),
  pageId: z.string().max(100).optional(),
  appId: z.string().max(100).optional(),
  appSecret: z.string().max(200).optional(),
  verifyToken: z.string().max(200).optional(),
  instagramBusinessAccountId: z.string().max(100).optional(),
});

const leadAdsConfigSchema = z.object({
  pageId: z.string().max(100).optional(),
  formId: z.string().max(100).optional(),
  accessToken: z.string().max(500).optional(),
});

const channelConfigSchema = z.object({
  autoReply: z.boolean().optional(),
  welcomeMessage: z.string().max(1000).optional(),
  businessName: z.string().max(200).optional(),
  whatsapp: whatsappConfigSchema.optional(),
  meta: metaConfigSchema.optional(),
  leadAds: leadAdsConfigSchema.optional(),
});

export const createChannelAccountSchema = z.object({
  channel: channelTypeEnum,
  name: z.string().min(1).max(200),
  externalAccountId: z.string().max(255).optional(),
  config: channelConfigSchema.optional(),
});

export const updateChannelAccountSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  status: z.enum(["active", "inactive", "pending"]).optional(),
  externalAccountId: z.string().max(255).nullable().optional(),
  config: channelConfigSchema.nullable().optional(),
});

export const widgetMessageSchema = z.object({
  visitorId: z.string().min(1).max(100),
  conversationId: z.string().max(100).optional(),
  displayName: z.string().max(200).optional(),
  text: z.string().min(1).max(10000),
});

export type CreateChannelAccountInput = z.infer<typeof createChannelAccountSchema>;
export type UpdateChannelAccountInput = z.infer<typeof updateChannelAccountSchema>;
export type WidgetMessageInput = z.infer<typeof widgetMessageSchema>;

// ── WhatsApp campaigns & templates ────────────────────────────────

export const createMessageTemplateSchema = z.object({
  name: z.string().min(1).max(120),
  metaTemplateName: z.string().min(1).max(120).regex(/^[a-z0-9_]+$/),
  language: z.string().min(2).max(10).optional(),
  category: z.enum(["MARKETING", "UTILITY", "AUTHENTICATION"]).optional(),
  headerText: z.string().max(255).nullable().optional(),
  bodyText: z.string().min(1).max(5000),
  footerText: z.string().max(255).nullable().optional(),
  variables: z.array(z.string()).optional(),
});

export const createCampaignSchema = z.object({
  name: z.string().min(1).max(200),
  templateId: z.string().uuid(),
  audienceType: z.enum(["all_customers", "leads", "manual"]),
  channelAccountId: z.string().uuid().nullable().optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  manualRecipients: z
    .array(
      z.object({
        phone: z.string().min(8).max(30),
        name: z.string().max(200).optional(),
        variables: z.record(z.string()).optional(),
      })
    )
    .optional(),
});

export type CreateMessageTemplateInput = z.infer<typeof createMessageTemplateSchema>;
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

// ── Automation (Phase 9) ──────────────────────────────────────────

const workflowTriggerEnum = z.enum([
  "message.received",
  "order.created",
  "order.paid",
  "lead.created",
  "conversation.handoff",
]);

const workflowConditionSchema = z.object({
  field: z.string().min(1),
  operator: z.enum(["equals", "contains", "not_equals"]),
  value: z.string(),
});

const workflowActionSchema = z.object({
  action: z.enum(["create_followup", "create_task", "handoff", "schedule_message"]),
  title: z.string().optional(),
  notes: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  delayHours: z.number().int().min(0).optional(),
  delayMinutes: z.number().int().min(0).optional(),
  text: z.string().optional(),
});

const workflowNodeSchema = z.object({
  nodeType: z.enum(["condition", "action"]),
  sortOrder: z.number().int().min(0).optional(),
  config: z.union([workflowConditionSchema, workflowActionSchema]),
});

export const createWorkflowSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  triggerType: workflowTriggerEnum,
  status: z.enum(["active", "inactive"]).optional(),
  nodes: z.array(workflowNodeSchema).optional(),
});

export const updateWorkflowSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  triggerType: workflowTriggerEnum.optional(),
  status: z.enum(["active", "inactive"]).optional(),
  nodes: z.array(workflowNodeSchema).optional(),
});

export const workflowExecutionSearchSchema = paginationSchema.extend({
  workflowId: z.string().uuid().optional(),
  status: z.enum(["pending", "running", "completed", "failed", "skipped"]).optional(),
});

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof updateWorkflowSchema>;

// ── Connectors (Phase 10) ─────────────────────────────────────────

const integrationProviderEnum = z.enum([
  "shopify", "woocommerce", "external_crm", "gym_software", "custom_api",
]);

export const createIntegrationSchema = z.object({
  provider: integrationProviderEnum,
  name: z.string().min(1).max(200),
  config: z.object({
    syncProducts: z.boolean().optional(),
    syncOrders: z.boolean().optional(),
    syncCustomers: z.boolean().optional(),
  }).optional(),
  credentials: z.object({
    apiUrl: z.string().url().optional(),
    apiKey: z.string().optional(),
    shopDomain: z.string().optional(),
    storeUrl: z.string().optional(),
    accessToken: z.string().optional(),
  }).optional(),
});

export const updateIntegrationSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  status: z.enum(["active", "inactive", "error"]).optional(),
  config: z.object({
    syncProducts: z.boolean().optional(),
    syncOrders: z.boolean().optional(),
    syncCustomers: z.boolean().optional(),
  }).nullable().optional(),
  credentials: z.object({
    apiUrl: z.string().url().optional(),
    apiKey: z.string().optional(),
    shopDomain: z.string().optional(),
    storeUrl: z.string().optional(),
    accessToken: z.string().optional(),
  }).nullable().optional(),
});

export const updateCommerceSettingsSchema = z.object({
  commerceMode: z.enum(["native", "connected"]).optional(),
  activeIntegrationId: z.string().uuid().nullable().optional(),
});

export type CreateIntegrationInput = z.infer<typeof createIntegrationSchema>;
export type UpdateIntegrationInput = z.infer<typeof updateIntegrationSchema>;
export type UpdateCommerceSettingsInput = z.infer<typeof updateCommerceSettingsSchema>;

export { z };
