---
name: ai-business-saas
description: >-
  Multi-tenant AI Business Commerce SaaS — CRM, commerce, MCP tools, social
  channels, payments, orders, invoices, shipping. Use when building or extending
  this platform, adding modules, MCP tools, channel adapters, connectors, or
  following the golden architecture rule Channel → Conversation → AI → MCP →
  Business Service → Repository.
---

# AI Business Commerce SaaS

## Product Principle

This is an **AI Business Operating Platform** — not a chatbot, not an MCP server alone.

> Any customer, from any supported channel, talks to the business AI, and the AI safely uses real CRM/commerce capabilities to complete business actions.

Build once. Add industries via **capabilities**. Add externals via **connectors**. Add channels via **adapters**.

## Mandatory Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js, TypeScript, App Router |
| Backend | Node.js, TypeScript, REST (no NestJS unless requested) |
| Database | MySQL, migrations, FKs, transactions |
| AI | Provider abstraction (`AIProvider` interface) |
| Tools | MCP server calling business services only |

## Golden Rule (never violate)

```text
CHANNEL → CONVERSATION → AI → MCP → BUSINESS SERVICE → REPOSITORY/CONNECTOR → MySQL/External API
```

Never: AI → raw SQL. Never: MCP → MySQL directly. Never: channel logic inside business services.

## Before Writing Code

1. Inspect existing repo; reuse utilities; do not overwrite working code.
2. Implement **one phase at a time** (see [phases.md](phases.md)).
3. Every operation is **tenant-scoped**: `getCustomer(tenantId, customerId)`.
4. Controllers thin; logic in services; persistence in repositories.
5. REST and MCP share the same business services — no duplicated logic.
6. AI never invents price, stock, payment status, tracking, or appointment slots.
7. Payment success only from **verified provider webhooks**, never customer claims.

## Module Pattern

Each backend module:

```text
controller.ts | service.ts | repository.ts | routes.ts | schema.ts | types.ts | index.ts
```

## Multi-Tenancy

- All core tables include `tenant_id`, `created_at`, `updated_at`.
- Soft delete via `deleted_at` where appropriate.
- Backend determines tenant from auth session — frontend never trusts client-supplied `tenant_id`.
- No cross-tenant queries.

## Generic Business Model

Use offering types: `PRODUCT`, `SERVICE`, `MEMBERSHIP`, `BOOKING`, `PROPERTY`, `COURSE`, `PACKAGE`.

Do **not** create industry-specific product tables (`gym_products`, etc.).

Enable features via `business_capabilities` config per tenant.

## MCP Security

- MCP session carries trusted tenant context.
- AI cannot supply arbitrary `tenant_id`, SQL, or credentials.
- MCP tools call existing business services only.

## API Response Format

Success: `{ "success": true, "data": {}, "meta": {} }`

Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`

## Development Phases

| Phase | Scope |
|-------|-------|
| 1 | Monorepo, auth, tenants, users/roles, migrations, logging |
| 2 | CRM: customers, leads, conversations, messages, tasks |
| 3 | Commerce: catalog, inventory, cart, orders |
| 4 | Payment abstraction, links, webhooks |
| 5 | Invoice, shipping |
| 6 | AI provider, sessions, intent, tool selection |
| 7 | MCP server + business tools |
| 8 | Channel adapters (WhatsApp, Instagram, etc.) |
| 9 | Workflows, automation, handoff |
| 10 | External connectors (Shopify, WooCommerce, etc.) |

Phases 1–10 are scaffolded. Priority: **social → lead → AI → payment → order** loop per [social-lead-flow.md](social-lead-flow.md).

## Social → Lead → Order Loop

```text
Social/Website Channel → Webhook → Adapter → Unified Message
  → Lead Engine → CRM (customer + lead + conversation)
  → AI Agent → MCP → Business Services → Payment Webhook → Order → Invoice → Shipping → Follow-up
```

Implementation anchors:
- **Lead Engine**: `apps/api/src/modules/leads/engine.ts`
- **Channel flow**: `apps/api/src/modules/channels/engine.ts`
- **MCP tools**: `packages/mcp-core/src/registry.ts` + `apps/api/src/mcp/executor.ts`
- **Channel capabilities**: `packages/channel-core/src/capabilities.ts`

## Key References

- **Social lead → AI sales → order automation (full spec)**: [social-lead-flow.md](social-lead-flow.md)
- Full architecture, database schema, MCP tools, flows: [reference.md](reference.md)
- Phase deliverables and checklists: [phases.md](phases.md)
