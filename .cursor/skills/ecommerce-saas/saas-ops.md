# SaaS operations, API, and production

## Dashboard

Role-aware. SaaS Owner: total/active businesses, subscriptions, revenue, orders, platform usage. Business: sales, orders, customers, products, inventory, revenue, pending orders, low stock, top products, recent orders. Staff: only permitted widgets.

## Settings (hierarchical)

Platform (SaaS Owner), business (Business Owner), store (Store Admin). Currency, timezone, tax, invoice, order, inventory, shipping, payment, notification, email, WhatsApp, SEO.

## Onboarding

Create Account → Create Business → Business Information → Choose Plan → Create Owner → Configure Store → Add Categories → Add Products → Ready.

## Subscriptions (Phase 04)

Plan, Subscription, SubscriptionFeature, TenantSubscription, Invoice, Payment.

Plans control max users/products/orders, storage, modules, features, API limits.

## Feature flags

Tenant-level, checked server-side: `whatsapp_enabled`, `advanced_reports_enabled`, `multi_warehouse_enabled`, `ai_enabled`.

## Notifications

Channels: In-App, Email, SMS, WhatsApp. Events: ORDER_CREATED, ORDER_CONFIRMED, ORDER_SHIPPED, ORDER_DELIVERED, LOW_STOCK, PAYMENT_FAILED, USER_CREATED. Provider adapters. Heavy work on queues.

## Reports (server-side aggregation)

Sales, Order, Product Sales, Customer Sales, Inventory, Low Stock, Payment, Refund, Tax. Do not calculate huge reports in the frontend.

## Audit log

```text
user_id, tenant_id, action, module, entity_type, entity_id,
old_values, new_values, ip_address, user_agent, created_at
```

Examples: PRODUCT_CREATED, PRODUCT_UPDATED, PRODUCT_DELETED, ORDER_STATUS_CHANGED, ROLE_CREATED, PERMISSION_CHANGED, USER_ROLE_CHANGED.

## API

Versioned REST. Consistent success/error envelope.

Swagger documents authentication, DTOs, responses, errors, permissions, pagination, filters.

## Security

JWT, refresh rotation, password hashing, rate limiting, CORS, CSRF strategy where applicable, input validation, SQL injection protection (Prisma), tenant isolation, permission guards, secure headers, audit logs, login attempt protection, activation/deactivation, password reset, token revocation.

Never expose password_hash, refresh_token, internal secrets, payment secrets.

## Logging and performance

Structured logs: request_id, user_id, tenant_id, route, method, status, duration, error. Never log passwords or secrets.

Pagination, select required fields, indexes, transactions, caching, queues, lazy loading, image optimization. Avoid N+1.

## Background jobs and webhooks

Queue: email, bulk import/export, reports, notifications, image processing, webhooks. API stays fast.

Webhooks: receive, validate, store, process async, idempotent. Never process the same payment/order webhook twice.

## Testing

Backend: unit, integration, authorization, tenant isolation. Critical: Tenant A user cannot access Tenant B data.

Frontend: component, permission, form validation.

E2E: login, create business, create user, create role, assign permission, create product, create order, update order.
