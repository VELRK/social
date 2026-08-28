# Social Media Lead → AI Sales → Order Automation

## Objective

Convert customer interactions from social media and website channels into CRM leads. The AI agent continues the conversation through the complete business transaction lifecycle.

**Supported channels:** Instagram comments/DMs, Facebook comments/messages, YouTube comments, WhatsApp, website chat, future channels.

**Same customer and lead context** must be maintained across channels.

## Golden Rule

```text
Social Interaction → Lead → CRM → AI Conversation → Business Data (MCP)
  → Product/Service → Payment (verified webhook) → Order → Invoice → Fulfillment → Follow-up
```

The platform is **AI Business Sales & Operations** — not a social chatbot.

Architecture:

```text
             INSTAGRAM / FACEBOOK / YOUTUBE / WHATSAPP / WEBSITE
                                │
                                ▼
                         CHANNEL ENGINE
                                │
                                ▼
                           LEAD ENGINE
                                │
                                ▼
                               CRM
                                │
                                ▼
                            AI AGENT
                                │
                                ▼
                               MCP
                    ┌───────────┼───────────┐
                    ▼           ▼           ▼
               COMMERCE     BOOKING    MEMBERSHIP
                    └───────────┼───────────┘
                                ▼
                             PAYMENT
                                │
                                ▼
                      VERIFIED WEBHOOK ONLY
                                │
                                ▼
                    ORDER / BOOKING / PLAN
                                │
                                ▼
                    INVOICE → SHIPPING → TRACKING
                                │
                                ▼
                         NOTIFICATION → FOLLOW-UP
```

Mandatory path: `CHANNEL → CONVERSATION → AI → MCP → BUSINESS SERVICE → REPOSITORY/CONNECTOR`

## Complete Business Flow

1. Channel webhook receives event
2. Channel adapter normalizes to `UnifiedMessage`
3. Customer identification (single record across channels via `customer_identities`)
4. **Lead Engine** creates/updates lead, links conversation
5. Message saved; AI session triggered if auto-reply enabled
6. AI detects intent; selects MCP tools
7. MCP calls business services (never raw SQL)
8. Cart → order (pending payment) → payment link
9. **Only verified payment webhook** confirms payment
10. Invoice + shipment jobs; customer notification; follow-up workflows

## Lead Engine

**Location:** `apps/api/src/modules/leads/engine.ts`

**Responsibilities:**
- Receive normalized channel events (via ConversationEngine)
- Identify tenant and customer
- Create or update lead with source channel
- Store external event ID in `lead_events`
- Link `conversations.lead_id`
- Update qualification from AI intent
- Dispatch `lead.created` workflow

**Lead sources:** `INSTAGRAM_COMMENT`, `INSTAGRAM_DM`, `FACEBOOK_COMMENT`, `FACEBOOK_MESSAGE`, `YOUTUBE_COMMENT`, `WHATSAPP`, `WEBSITE`, `MOBILE_APP`, `MANUAL`, `API`

**Lead states (DB):** `new`, `contacted`, `qualified`, `converted`, `lost`

Map spec states: `NEW_LEAD→new`, `CONTACTED/QUALIFYING→contacted`, `QUALIFIED/PURCHASE_INTENT/PAYMENT_PENDING→qualified`, `CONVERTED→converted`, `LOST→lost`, `HUMAN_REQUIRED→handoff conversation + contacted`

## Customer Identity

One internal customer across channels:

```text
Customer CUST_10001
  ├── Instagram identity
  ├── Facebook identity
  ├── WhatsApp identity
  └── Website identity
```

- Do **not** duplicate customers when channel changes
- Maintain `customer_id`, `lead_id`, `conversation_id` through lifecycle
- Do **not** scrape private phone numbers from social media
- Phone stored only when customer voluntarily provides or authorized API flow
- Link identities: `POST /customers/:id/identities`

## AI Intent Detection

Intents in `packages/ai-core`: `price_enquiry`, `stock_enquiry`, `purchase_intent`, `product_search`, `payment`, `order_status`, `human_request`, etc.

AI must use MCP for all business facts. **Never invent:** price, stock, payment status, order status, tracking, invoice numbers, slots.

If data unavailable → ask or hand off (`automation.handoff`).

## MCP Business Tools

MCP is the AI-facing layer. **MCP must NOT execute arbitrary SQL.**

| Category | Tools |
|----------|-------|
| CRM | `customer.search/get/create/update`, `lead.get/create/update/qualify`, `conversation.get/history`, `task.create`, `followup.create` |
| Commerce | `catalog.search/get/categories/check_stock`, `cart.create/get/add_item/remove_item/calculate` |
| Orders | `order.create_pending/get/status/cancel` |
| Payment | `payment.create_link/get_status` |
| Invoice | `invoice.generate/get` |
| Shipping | `shipping.create/get_tracking/status` |
| Communication | `communication.send` |
| Automation | `automation.create_followup/assign_agent/handoff` |

Registry: `packages/mcp-core/src/registry.ts`  
Executor: `apps/api/src/mcp/executor.ts`

## Product Purchase Flow

```text
Customer confirms → cart.create → cart.add_item → cart.calculate
  → order.create_pending → payment.create_link → send link
```

Order stays `pending_payment` until verified webhook.

Customer saying "I paid" must **NOT** mark payment successful.

## Payment Security

```text
Payment Link → Provider → Customer Pays → Webhook → Verify signature/ID/amount/currency
  → DB transaction → PAYMENT_SUCCESS → order.paid workflow → invoice + shipment jobs
```

## Order Automation (post-payment)

```text
PAYMENT_SUCCESS → ORDER_CONFIRMED → INVOICE → SHIPMENT → TRACKING → NOTIFICATION
```

Record every status change in `order_status_history`.

## Channel Capabilities

**Location:** `packages/channel-core/src/capabilities.ts`

```typescript
interface ChannelCapabilities {
  canReceiveComments: boolean;
  canReplyToComments: boolean;
  canReceiveMessages: boolean;
  canSendMessages: boolean;
  canGetUserIdentity: boolean;
}
```

Check capability before action. YouTube cannot reply to comments — graceful fallback.

## Webhook Idempotency

Store `external_event_id` / `external_message_id`. If already processed → return success, do not reprocess.

Tables: `channel_webhook_events`, `payment_webhooks`, `lead_events`.

## Tenant Isolation

Every query: `getX(tenantId, id)`. Tenant from auth session only.

## Human Handoff

Trigger when: customer requests human, low AI confidence, refund/dispute, unsupported request.

Flow: `automation.handoff` → conversation status `handoff` → CRM task → stop auto-reply per tenant config.

## Cross-Channel Continuation (Instagram → WhatsApp)

Retain: `tenant_id`, `customer_id`, `lead_id`, `conversation_id`, `product_id`, `cart_id`.

Link new channel identity to existing customer — do not create unrelated lead.

## Follow-Up Engine

Use **workflow engine** — not hardcoded AI timers.

Examples: lead no-response, payment link unpaid, shipment tracking, delivery thank-you, repeat sales.

## External Connectors

```text
AI → MCP → Business Service → Connector Manager
  ├── Native MySQL
  ├── Shopify / WooCommerce
  └── Custom API
```

Native and external commerce share the same abstraction (`CommerceConnector`).

## Database (key tables)

`leads`, `lead_sources`, `lead_events`, `customers`, `customer_identities`, `conversations`, `messages`, `channel_accounts`, `channel_webhook_events`, `ai_sessions`, `ai_tool_calls`, `payments`, `payment_webhooks`, `orders`, `order_items`, `order_status_history`, `invoices`, `shipments`, `followups`, `tasks`, `audit_logs`

Migration for lead events: `infrastructure/migrations/012_lead_engine.sql`

## Social Auto-Reply Configuration

Per-tenant rules in `channel_accounts.config`: auto-reply, lead creation, WhatsApp offer, spam filter, human handoff.

Pipeline: Comment → AI classification → business rule → policy check → reply or ignore/review.

## Implementation Status

| Component | Status |
|-----------|--------|
| Lead Engine (auto-capture, qualify) | Implemented |
| Channel → lead linking | Implemented |
| MCP cart/order/invoice/shipping/communication | Implemented |
| AI intents (price/stock/purchase/human) | Implemented |
| Customer identity linking API | Implemented |
| Channel capabilities matrix | Implemented |
| Real Meta/WhatsApp/YouTube APIs | WhatsApp Cloud API implemented; Instagram/Facebook/YouTube still mock |
| Production payment providers | Razorpay implemented; Stripe not yet |
| Background job worker | Inline jobs — add queue worker |
| Audit log writes | Table exists — wire AuditService |

## Build Checklist for New Channel Features

1. Add/update adapter in `packages/channel-core`
2. Wire webhook in `channels/webhook-routes.ts`
3. Ensure Lead Engine receives `interactionType` (comment vs dm)
4. Add MCP communication tool if outbound needed
5. Test idempotency with duplicate webhook payloads
6. Never bypass payment webhook verification
