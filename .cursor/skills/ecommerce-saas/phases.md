# Phased delivery

Do not generate the entire application as one huge uncontrolled implementation.

## PHASE 01 — Foundation (implemented in repo)

Project setup, database, Prisma, authentication, users, tenants, RBAC, modules, permissions, audit.

Code lives in `apps/api` (NestJS) and `apps/web` (Next.js admin). Ecommerce catalog/order tables are intentionally not created yet.

## PHASE 02 — Ecommerce core (implemented in repo)

Products, categories, brands, attributes, variants, media, inventory, warehouses.

Do not recreate Phase 01 auth/tenant/RBAC. Catalog tables are tenant-scoped. Stock never changes without a `stock_movements` row.

## PHASE 03 — Commerce (implemented in repo)

Customers, cart, wishlist, orders, payments, shipping, coupons, offers.

Do not recreate Phase 01/02. Orders are never physically deleted. Stock only changes through `stock_movements` inside the order transaction. Payment adapters are provider-independent (COD, Manual, Razorpay/Stripe stubs).

## PHASE 04 — SaaS (implemented in repo)

Plans, subscriptions, billing invoices, feature flags, business onboarding.

Do not recreate Phase 01–03. Platform owns the plan catalog and assigns subscriptions. Tenant queries are scoped by JWT. Feature flags and plan limits are enforced in services, not only in the UI.

## PHASE 05 — Operations

Reports, notifications, integrations, webhooks, queues, background jobs.

Reports UI and server-side aggregation shipped with Phase 06. Notifications, queues, and webhooks are still open.

## PHASE 06 — Frontend completion (implemented in repo)

Dashboards, shared tables/search/pagination/toasts, role permission matrix, reports, grouped settings, responsive admin shell.

Do not recreate Phase 01–04. Reports are tenant-scoped and aggregated in the API, not in the browser.

## PHASE 07 — Production (implemented in repo)

Health readiness, structured request logs, Docker Compose, backup and deployment docs, extra tenant-isolation tests.

When a later phase is requested, inspect what already shipped and extend it. Do not recreate auth, tenant, or RBAC.
