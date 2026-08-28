# AI Business Commerce SaaS — Full Reference

## Architecture Diagram

```text
CUSTOMER CHANNELS (Instagram, Facebook, WhatsApp, YouTube, Website, Voice)
      ↓
CHANNEL GATEWAY (webhooks/adapters)
      ↓
CONVERSATION ENGINE (identity, state, history, context)
      ↓
AI AGENT (understand, retrieve, decide, respond, execute)
      ↓
MCP CLIENT → MCP BUSINESS SERVER (tools)
      ↓
BUSINESS SERVICES
      ↓
MySQL / External APIs (Shopify, payment, shipping, etc.)
```

## Core Database Tables

All applicable tables: `tenant_id`, `created_at`, `updated_at`, optional `deleted_at`.

**Tenancy & Auth:** tenants, tenant_users, roles, permissions, user_roles

**CRM:** customers, customer_identities, leads, lead_sources, conversations, conversation_participants, messages, message_attachments

**Business Config:** business_profiles, business_capabilities

**Catalog:** products, product_categories, product_variants, product_attributes, inventory

**Commerce:** carts, cart_items, orders, order_items, order_status_history

**Payments:** payments, payment_transactions, payment_webhooks

**Billing:** invoices, invoice_items

**Fulfillment:** shipments, shipment_events

**Scheduling:** appointments, bookings, memberships

**Automation:** workflows, workflow_nodes, workflow_actions, workflow_executions, followups, tasks

**Channels:** channel_accounts, channel_credentials

**Integrations:** integrations, integration_credentials

**AI:** ai_sessions, ai_messages, ai_tool_calls, ai_decisions

**Audit:** audit_logs

## Offering Types

`PRODUCT` | `SERVICE` | `MEMBERSHIP` | `BOOKING` | `PROPERTY` | `COURSE` | `PACKAGE`

## Business Capabilities (examples)

**Retail:** catalog, inventory, cart, order, payment, invoice, shipping

**Gym:** membership, appointment, payment, invoice, followup

**Real Estate:** property, lead, appointment, booking, payment, followup

AI tools enabled per tenant capabilities only.

## MCP Tools

**CRM:** customer.search/get/create/update, lead.search/create/update, conversation.get/history, task.create, followup.create

**Catalog:** catalog.search/get/categories, product.get_price/check_stock/get_variants

**Cart:** cart.create/get/add_item/remove_item/calculate

**Payment:** payment.create_link/get_status

**Orders:** order.create_pending/get/cancel/status

**Invoice:** invoice.generate/get

**Shipping:** shipping.create/get_tracking/status

**Appointment:** appointment.available_slots/create/cancel

**Membership:** membership.plans/create/status

**Communication:** send_whatsapp/instagram/facebook/email

**Automation:** create_followup, schedule_message, assign_agent, handoff

## AI Agent Flow

```text
Message → Identify Customer → Load Context → Detect Intent
→ Determine Data Needs → Call MCP → Validate Result
→ Apply Business Rules → Generate Response → Send → Save
```

## Payment Flow

```text
AI → MCP payment.create_link → Provider → Customer Pays
→ Webhook → Verify signature/amount/currency/order
→ DB Transaction → Payment SUCCESS → Confirm Order
```

Never mark paid from customer saying "I paid".

## Order Statuses

PENDING_PAYMENT → PAID → ORDER_CONFIRMED → PROCESSING → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED

Failures: PAYMENT_FAILED, CANCELLED, REFUNDED

## Post-Payment Workflow

Payment webhook → verify → update payment → confirm order → generate invoice → create shipment → store tracking → notify customer. Use retryable jobs for downstream failures.

## Customer Identity

One internal customer, multiple channel identities. Link only via verified signals (auth, phone provided by customer, explicit channel continuation). Never scrape private phone numbers from social platforms.

## Connector Interface

```ts
interface CommerceConnector {
  searchProducts(input: ProductSearchInput): Promise<Product[]>;
  getProduct(id: string): Promise<Product>;
  checkStock(id: string): Promise<StockResult>;
  createOrder(input: CreateOrderInput): Promise<Order>;
}
```

Native mode: MCP → API → MySQL. Connected mode: MCP → Connector → External API.

## Unified Message Format

```ts
interface UnifiedMessage {
  tenantId: string;
  channel: ChannelType;
  externalConversationId: string;
  externalMessageId: string;
  externalUserId?: string;
  text?: string;
  attachments?: Attachment[];
  timestamp: Date;
}
```

## Webhook Idempotency

Store `external_event_id`. If already processed, return success without reprocessing.

## Audit Log Fields

tenant_id, actor_type, actor_id, action, resource_type, resource_id, input_summary, result_summary, created_at. For AI: ai_session_id, tool_name, tool_arguments, tool_result_summary.

## Security Checklist

Auth, RBAC, tenant isolation, input validation, rate limiting, webhook verification, encrypted credentials, audit logging, no raw SQL from AI, no cross-tenant queries, no secrets in frontend/logs.

## Onboarding Flow

Account → business → business type → profile → capabilities → channels → catalog → payment → shipping → AI rules → test → activate.
