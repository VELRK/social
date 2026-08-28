// ── API Response ──────────────────────────────────────────────

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

// ── Auth ────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface AuthTenant {
  id: string;
  name: string;
  slug: string;
}

export interface AuthContext {
  user: AuthUser;
  tenant: AuthTenant;
  roles: string[];
  permissions: string[];
}

export interface JwtPayload {
  sub: string;
  tenantId: string;
  email: string;
  roles: string[];
  permissions: string[];
  iat?: number;
  exp?: number;
}

// ── Tenant ──────────────────────────────────────────────────────

export type TenantStatus = "active" | "suspended" | "pending";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  createdAt: Date;
  updatedAt: Date;
}

// ── User ────────────────────────────────────────────────────────

export type UserStatus = "active" | "inactive" | "pending";

export interface User {
  id: string;
  tenantId: string;
  email: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

// ── Roles & Permissions ─────────────────────────────────────────

export interface Role {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Permission {
  id: string;
  code: string;
  description: string | null;
  createdAt: Date;
}

// ── Business ────────────────────────────────────────────────────

export type BusinessType =
  | "retail"
  | "clothing"
  | "jewellery"
  | "gym"
  | "real_estate"
  | "restaurant"
  | "education"
  | "clinic"
  | "services"
  | "d2c"
  | "other";

export type OfferingType =
  | "PRODUCT"
  | "SERVICE"
  | "MEMBERSHIP"
  | "BOOKING"
  | "PROPERTY"
  | "COURSE"
  | "PACKAGE";

export type BusinessCapability =
  | "catalog"
  | "inventory"
  | "cart"
  | "order"
  | "payment"
  | "invoice"
  | "shipping"
  | "membership"
  | "appointment"
  | "booking"
  | "property"
  | "lead"
  | "followup";

export interface BusinessProfile {
  id: string;
  tenantId: string;
  businessType: BusinessType;
  displayName: string;
  timezone: string;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
}

// ── Channels ────────────────────────────────────────────────────

export type ChannelType =
  | "whatsapp"
  | "instagram"
  | "facebook"
  | "youtube"
  | "website"
  | "mobile"
  | "voice";

export interface UnifiedMessage {
  tenantId: string;
  channel: ChannelType;
  externalConversationId: string;
  externalMessageId: string;
  externalUserId?: string;
  externalEventId?: string;
  displayName?: string;
  text?: string;
  /** comment | dm | message — used by Lead Engine for source mapping */
  interactionType?: "comment" | "dm" | "message";
  timestamp: Date;
}

// ── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

// ── CRM ─────────────────────────────────────────────────────────

export type CustomerStatus = "active" | "inactive" | "blocked";
export type LeadStatus = "new" | "contacted" | "qualified" | "converted" | "lost";
export type ConversationStatus = "open" | "closed" | "handoff";
export type TaskStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high";
export type FollowupStatus = "pending" | "completed" | "cancelled";
export type MessageDirection = "inbound" | "outbound";
export type SenderType = "customer" | "user" | "ai" | "system";
export type ParticipantType = "customer" | "user" | "ai";

export interface Customer {
  id: string;
  tenantId: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  status: CustomerStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerIdentity {
  id: string;
  tenantId: string;
  customerId: string;
  channel: ChannelType;
  externalId: string;
  displayName: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LeadSource {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Lead {
  id: string;
  tenantId: string;
  customerId: string | null;
  sourceId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  status: LeadStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Conversation {
  id: string;
  tenantId: string;
  customerId: string | null;
  leadId: string | null;
  channel: ChannelType;
  externalConversationId: string | null;
  status: ConversationStatus;
  assignedUserId: string | null;
  lastMessageAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  tenantId: string;
  conversationId: string;
  senderType: SenderType;
  senderId: string | null;
  direction: MessageDirection;
  content: string;
  channelMessageId: string | null;
  createdAt: Date;
}

export interface Task {
  id: string;
  tenantId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignedUserId: string | null;
  customerId: string | null;
  leadId: string | null;
  conversationId: string | null;
  dueAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Followup {
  id: string;
  tenantId: string;
  customerId: string | null;
  leadId: string | null;
  conversationId: string | null;
  type: string;
  notes: string | null;
  scheduledAt: Date;
  status: FollowupStatus;
  assignedUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ── Commerce Catalog ────────────────────────────────────────────

export type ProductStatus = "draft" | "active" | "archived";
export type VariantStatus = "active" | "inactive";

export interface ProductCategory {
  id: string;
  tenantId: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Product {
  id: string;
  tenantId: string;
  categoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  offeringType: OfferingType;
  basePrice: number;
  currency: string;
  status: ProductStatus;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductAttribute {
  id: string;
  tenantId: string;
  productId: string;
  name: string;
  values: string[];
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductVariant {
  id: string;
  tenantId: string;
  productId: string;
  sku: string | null;
  name: string;
  price: number;
  currency: string;
  attributes: Record<string, string> | null;
  status: VariantStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface Inventory {
  id: string;
  tenantId: string;
  variantId: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number | null;
  trackInventory: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StockResult {
  variantId: string;
  inStock: boolean;
  quantity: number;
  available: number;
  reserved: number;
}

// ── Commerce Cart ───────────────────────────────────────────────

export type CartStatus = "active" | "abandoned" | "converted" | "expired";

export interface Cart {
  id: string;
  tenantId: string;
  customerId: string | null;
  conversationId: string | null;
  status: CartStatus;
  currency: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CartItem {
  id: string;
  tenantId: string;
  cartId: string;
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string | null;
  quantity: number;
  unitPrice: number;
  currency: string;
  lineTotal: number;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CartCalculation {
  cartId: string;
  currency: string;
  itemCount: number;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  items: CartItem[];
}

// ── Commerce Orders ─────────────────────────────────────────────

export type OrderStatus =
  | "pending_payment"
  | "confirmed"
  | "processing"
  | "packed"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "payment_failed"
  | "cancelled"
  | "refunded";

export type PaymentStatus = "unpaid" | "partial" | "paid" | "refunded";

export interface OrderAddress {
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface Order {
  id: string;
  tenantId: string;
  orderNumber: string;
  customerId: string | null;
  cartId: string | null;
  conversationId: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  currency: string;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  shippingAddress: OrderAddress | null;
  billingAddress: OrderAddress | null;
  notes: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  id: string;
  tenantId: string;
  orderId: string;
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  currency: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderStatusHistoryEntry {
  id: string;
  tenantId: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedByUserId: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface OrderDetail extends Order {
  items: OrderItem[];
}

// ── Payments ────────────────────────────────────────────────────

export type PaymentRecordStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "refunded";

export type PaymentTransactionType = "charge" | "refund" | "capture";
export type PaymentTransactionStatus = "pending" | "succeeded" | "failed";
export type PaymentWebhookStatus = "received" | "processed" | "failed" | "ignored";
export type PaymentProviderName = "mock" | "razorpay" | "stripe";

export interface Payment {
  id: string;
  tenantId: string;
  orderId: string;
  customerId: string | null;
  provider: PaymentProviderName;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  status: PaymentRecordStatus;
  paymentLinkUrl: string | null;
  idempotencyKey: string;
  metadata: Record<string, unknown> | null;
  expiresAt: Date | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentTransaction {
  id: string;
  tenantId: string;
  paymentId: string;
  type: PaymentTransactionType;
  amount: number;
  currency: string;
  status: PaymentTransactionStatus;
  providerTransactionId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export interface PaymentWebhook {
  id: string;
  tenantId: string;
  provider: string;
  eventType: string;
  providerEventId: string;
  paymentId: string | null;
  status: PaymentWebhookStatus;
  processedAt: Date | null;
  errorMessage: string | null;
  createdAt: Date;
}

// ── Invoices & Shipping ───────────────────────────────────────────

export type InvoiceStatus = "draft" | "issued" | "paid" | "void";

export interface Invoice {
  id: string;
  tenantId: string;
  orderId: string;
  invoiceNumber: string;
  customerId: string | null;
  status: InvoiceStatus;
  currency: string;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  issuedAt: Date;
  dueAt: Date | null;
  paidAt: Date | null;
  billingAddress: OrderAddress | null;
  notes: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface InvoiceItem {
  id: string;
  tenantId: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  currency: string;
  sortOrder: number;
  createdAt: Date;
}

export interface InvoiceDetail extends Invoice {
  items: InvoiceItem[];
}

export type ShipmentStatus =
  | "pending"
  | "label_created"
  | "picked_up"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "failed"
  | "returned";

export type ShippingProviderName = "mock" | "shiprocket" | "delhivery";

export interface Shipment {
  id: string;
  tenantId: string;
  orderId: string;
  invoiceId: string | null;
  provider: ShippingProviderName;
  providerShipmentId: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  status: ShipmentStatus;
  carrier: string | null;
  shippingAddress: OrderAddress | null;
  estimatedDeliveryAt: Date | null;
  deliveredAt: Date | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ShipmentEvent {
  id: string;
  tenantId: string;
  shipmentId: string;
  status: string;
  description: string | null;
  location: string | null;
  occurredAt: Date;
  createdAt: Date;
}

export interface ShipmentTracking {
  shipmentId: string;
  trackingNumber: string | null;
  status: ShipmentStatus;
  carrier: string | null;
  trackingUrl: string | null;
  estimatedDeliveryAt: Date | null;
  deliveredAt: Date | null;
  events: ShipmentEvent[];
}

export type BackgroundJobStatus = "pending" | "processing" | "completed" | "failed";
export type BackgroundJobType = "invoice.generate" | "shipment.create";

export interface BackgroundJob {
  id: string;
  tenantId: string;
  jobType: BackgroundJobType;
  payload: Record<string, unknown>;
  status: BackgroundJobStatus;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  scheduledAt: Date;
  processedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ── Channels ────────────────────────────────────────────────────

export type ChannelAccountStatus = "active" | "inactive" | "pending";
export type ChannelWebhookEventStatus = "received" | "processed" | "ignored" | "failed";

export interface WhatsAppChannelConfig {
  phoneNumberId: string;
  accessToken: string;
  verifyToken?: string;
  appSecret?: string;
  wabaId?: string;
}

export interface MetaChannelConfig {
  accessToken?: string;
  pageId?: string;
  appId?: string;
  appSecret?: string;
  verifyToken?: string;
  instagramBusinessAccountId?: string;
}

export interface LeadAdsConfig {
  pageId?: string;
  formId?: string;
  accessToken?: string;
}

export interface ChannelAccountConfig {
  autoReply?: boolean;
  welcomeMessage?: string;
  businessName?: string;
  whatsapp?: WhatsAppChannelConfig;
  meta?: MetaChannelConfig;
  leadAds?: LeadAdsConfig;
}

export interface ChannelAccount {
  id: string;
  tenantId: string;
  channel: ChannelType;
  name: string;
  status: ChannelAccountStatus;
  externalAccountId: string | null;
  widgetKey: string | null;
  config: ChannelAccountConfig | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChannelWebhookEvent {
  id: string;
  tenantId: string;
  channelAccountId: string;
  externalEventId: string;
  eventType: string;
  status: ChannelWebhookEventStatus;
  errorMessage: string | null;
  createdAt: Date;
  processedAt: Date | null;
}

export interface ChannelProcessResult {
  conversationId: string;
  messageId: string;
  customerId: string | null;
  aiReply?: string;
  aiSessionId?: string;
}

// ── Automation ────────────────────────────────────────────────────

export type WorkflowStatus = "active" | "inactive";
export type WorkflowNodeType = "condition" | "action";
export type WorkflowExecutionStatus = "pending" | "running" | "completed" | "failed" | "skipped";

export type WorkflowTriggerType =
  | "message.received"
  | "order.created"
  | "order.paid"
  | "lead.created"
  | "conversation.handoff";

export type WorkflowActionType =
  | "create_followup"
  | "create_task"
  | "handoff"
  | "schedule_message";

export interface WorkflowConditionConfig {
  field: string;
  operator: "equals" | "contains" | "not_equals";
  value: string;
}

export interface WorkflowActionConfig {
  action: WorkflowActionType;
  title?: string;
  notes?: string;
  priority?: "low" | "medium" | "high";
  delayHours?: number;
  delayMinutes?: number;
  text?: string;
}

export interface WorkflowNode {
  id: string;
  tenantId: string;
  workflowId: string;
  nodeType: WorkflowNodeType;
  sortOrder: number;
  config: WorkflowConditionConfig | WorkflowActionConfig;
  createdAt: Date;
  updatedAt: Date;
}

export interface Workflow {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  triggerType: WorkflowTriggerType;
  status: WorkflowStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkflowDetail extends Workflow {
  nodes: WorkflowNode[];
}

export interface WorkflowExecution {
  id: string;
  tenantId: string;
  workflowId: string;
  triggerEvent: string;
  status: WorkflowExecutionStatus;
  context: Record<string, unknown> | null;
  results: Record<string, unknown> | null;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

export interface WorkflowTriggerContext {
  channel?: string;
  conversationId?: string;
  customerId?: string;
  leadId?: string;
  orderId?: string;
  messageText?: string;
  intent?: string;
  [key: string]: unknown;
}

// ── Connectors ────────────────────────────────────────────────────

export type CommerceMode = "native" | "connected";
export type IntegrationProvider =
  | "shopify"
  | "woocommerce"
  | "external_crm"
  | "gym_software"
  | "custom_api";
export type IntegrationStatus = "active" | "inactive" | "error";

export interface IntegrationConfig {
  syncProducts?: boolean;
  syncOrders?: boolean;
  syncCustomers?: boolean;
  [key: string]: unknown;
}

export interface Integration {
  id: string;
  tenantId: string;
  provider: IntegrationProvider;
  name: string;
  status: IntegrationStatus;
  config: IntegrationConfig | null;
  hasCredentials: boolean;
  lastSyncedAt: Date | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommerceSettings {
  commerceMode: CommerceMode;
  activeIntegrationId: string | null;
  activeIntegration: Integration | null;
}

// ── AI ────────────────────────────────────────────────────────────

export type AIProviderName = "mock" | "openai" | "gemini" | "ollama";
export type AISessionStatus = "active" | "closed";
export type AIMessageRole = "user" | "assistant" | "system" | "tool";
export type AIToolCallStatus = "pending" | "success" | "failed";

export interface TenantAISettings {
  tenantId: string;
  provider: AIProviderName;
  model: string | null;
  systemPrompt: string | null;
  temperature: number;
  maxTokens: number;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AISession {
  id: string;
  tenantId: string;
  conversationId: string | null;
  customerId: string | null;
  channel: string;
  status: AISessionStatus;
  context: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AIMessage {
  id: string;
  tenantId: string;
  sessionId: string;
  role: AIMessageRole;
  content: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export interface AIDecision {
  id: string;
  tenantId: string;
  sessionId: string;
  messageId: string | null;
  intent: string;
  confidence: number;
  selectedTools: string[] | null;
  reasoning: string | null;
  createdAt: Date;
}

export interface AISessionDetail extends AISession {
  messages: AIMessage[];
}

export interface AIChatResult {
  sessionId: string;
  userMessage: AIMessage;
  assistantMessage: AIMessage;
  intent: string;
  confidence: number;
  selectedTools: string[];
  reasoning: string;
  toolResults?: Array<{ tool: string; success: boolean; data?: unknown; error?: string }>;
}
