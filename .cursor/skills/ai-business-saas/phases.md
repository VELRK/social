# Development Phases

## Phase 1 — Foundation

- [x] Monorepo (npm workspaces)
- [x] Next.js web app scaffold
- [x] Node.js API scaffold
- [x] MySQL migrations (tenants, users, roles, permissions)
- [x] Authentication (JWT)
- [x] Tenant system
- [x] Users / roles / permissions
- [x] Structured logging
- [ ] Rate limiting (Phase 1 polish)
- [ ] Integration tests for auth/tenant isolation

## Phase 2 — CRM

- [x] Customers + customer_identities
- [x] Leads + lead_sources
- [x] Conversations + messages + attachments schema
- [x] Tasks
- [x] Follow-ups
- [x] CRM REST API (tenant-scoped)
- [x] CRM frontend pages

## Phase 3 — Commerce

### 3.1 Catalog schema ✅
- [x] Migration: product_categories, products, product_variants, product_attributes, inventory
- [x] Shared types + validation schemas
- [x] Permissions: catalog.read/write, inventory.read/write

### 3.2 Catalog API ✅
- [x] Categories REST endpoints
- [x] Products REST endpoints (search, CRUD)

### 3.3 Variants + inventory API ✅
- [x] Product attributes (list, create)
- [x] Variants CRUD (nested under products + top-level)
- [x] Inventory get/update/adjust
- [x] Stock availability check endpoint

### 3.4 Cart API ✅
- [x] Migration: carts, cart_items
- [x] Permissions: carts.read/write
- [x] Cart CRUD + item add/update/remove
- [x] Calculate totals endpoint (tax placeholder)

### 3.5 Orders API ✅
- [x] Migration: orders, order_items, order_status_history
- [x] Create from cart or direct line items
- [x] Status updates with history tracking
- [x] Stock reservation on create, release on cancel

### 3.6 Commerce frontend ✅
- [x] Categories & products management
- [x] Inventory viewer/editor
- [x] Carts list with detail modal
- [x] Orders list & detail with status updates

## Phase 4 — Payment ✅

- [x] Migration: payments, payment_transactions, payment_webhooks
- [x] Payment provider abstraction (mock provider)
- [x] Payment link creation with idempotency
- [x] Webhook verification + order confirmation on success
- [x] Payment UI on order detail page

## Phase 5 — Invoice + Shipping ✅

- [x] Migration: invoices, invoice_items, shipments, shipment_events, background_jobs
- [x] Invoice generation from paid orders + print-ready HTML PDF
- [x] Shipping provider abstraction (mock provider)
- [x] Shipment creation + tracking events
- [x] Retryable background jobs (invoice + shipment on payment success)
- [x] Frontend: invoices, shipments, jobs pages

## Phase 6 — AI ✅

- [x] `packages/ai-core` — AIProvider abstraction (mock, OpenAI, Gemini, Ollama)
- [x] Migration: ai_sessions, ai_messages, ai_tool_calls, ai_decisions, tenant_ai_settings
- [x] Intent detection + capability-based tool selection
- [x] AI chat API with session context
- [x] Frontend: AI settings + chat UI

## Phase 7 — MCP ✅

- [x] `packages/mcp-core` — tool registry, schemas, arg resolver, result formatting
- [x] `apps/api/src/mcp` — BusinessToolExecutor calling existing services (no direct SQL)
- [x] REST: `GET /api/v1/mcp/tools`, `POST /api/v1/mcp/invoke`
- [x] `apps/mcp-server` — MCP stdio server exposing all business tools
- [x] AI chat executes selected tools and includes real results in responses

## Phase 8 — Channels ✅

- [x] Migration: channel_accounts, channel_webhook_events
- [x] `packages/channel-core` — ChannelAdapter abstraction + adapters (website, WhatsApp, Instagram, Facebook, YouTube)
- [x] Conversation engine: UnifiedMessage → customer identity → conversation → message → AI auto-reply
- [x] Channel account CRUD API + webhook endpoints with signature verification
- [x] Public website chat widget API + embeddable UI at `/widget/[key]`
- [x] Frontend: channel management page

## Phase 9 — Automation ✅

- [x] Migration: workflows, workflow_nodes, workflow_executions
- [x] Workflow engine with triggers, conditions, and actions
- [x] Actions: create_followup, create_task, handoff, schedule_message (stub)
- [x] Triggers wired: message.received, order.created, order.paid, lead.created, conversation.handoff
- [x] REST API: workflow CRUD, executions list, test endpoint
- [x] Frontend: automation workflows page with presets

## Phase 10 — Connectors ✅

- [x] Migration: integrations table, commerce_mode on business_profiles
- [x] `packages/connector-core` — CommerceConnector interface + mock external providers
- [x] Native connector (MySQL services) vs connected mode per tenant
- [x] Connector factory routes MCP catalog/order tools through active integration
- [x] REST API: integrations CRUD, test connection, commerce mode settings
- [x] Frontend: integrations management page
