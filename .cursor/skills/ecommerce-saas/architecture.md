# Architecture

## Layers

```text
Frontend Next.js
  → API Client
  → NestJS REST API
  → Application Services
  → Prisma
  → MySQL

Optional: Redis, Queue, Workers, Object Storage,
Payment Gateway, Shipping Provider, Email, WhatsApp
```

Never place business logic directly inside controllers.

```text
Controller → DTO → Guard → Service → Repository/Prisma → Database
```

## Multi-tenant

A tenant is a business/company using the SaaS.

```text
SaaS Owner
├── Business A
├── Business B
├── Business C
└── Business D
```

Business A must NEVER access Business B customers, products, orders, inventory, or reports.

Every tenant-owned table must contain `tenant_id`. Tenant isolation is mandatory.

Never trust `tenant_id` sent from the frontend.

Resolve tenant from:

- authenticated user
- tenant membership
- subdomain/domain where applicable
- server-side context

All database queries must apply tenant scope.

For every service method:

```typescript
findProduct(tenantId, productId)
```

NOT `findProduct(productId)`.

Bad:

```typescript
prisma.product.findUnique({ where: { id } });
```

Correct:

```typescript
prisma.product.findFirst({
  where: { id, tenantId },
});
```

Platform is a seeded tenant (`is_platform = true`, slug `platform`). Platform users operate in that tenant context. Business data lives on business tenants. JWT carries `userId` + current `tenantId` resolved from membership, never from an unvalidated client field.

## Database rules

- UUID or safe string IDs consistently
- Tables include `id`, `created_at`, `updated_at`, `deleted_at` where appropriate
- Tenant-owned tables include `tenant_id`
- Foreign keys required
- Index `tenant_id`, `sku`, `slug`, `email`, `phone`, `status`, `created_at` according to actual query patterns — do not index blindly
- Prisma migrations only — never manually modify production without a migration

## Transactions

Use database transactions for:

```text
Create order
Update inventory
Payment processing
Refund
Stock transfer
Role permission updates
Subscription updates
```

Order creation + order items + stock deduction + stock movement + payment record must be one safe transaction.

## Concurrency

Protect inventory from race conditions. Never rely on read stock → calculate → write stock without transaction/concurrency protection. Prevent overselling.

## Soft delete

Important entities use `deleted_at`. Never physically delete transactional data such as completed orders.

Before deleting: check dependencies, transactional references, permissions, tenant ownership.

## Security stack

```text
JWT
+ Tenant Guard
+ Permission Guard
+ Service-level tenant filtering
+ Database constraints
```

Frontend hiding a button is NOT security.

## NestJS domains (create when the phase requires them)

```text
auth, users, tenants, businesses, roles, permissions, modules,
dashboard, products, categories, brands, attributes, inventory,
warehouses, customers, addresses, orders, order-items, payments,
shipping, coupons, offers, cart, wishlist, reviews, media,
notifications, reports, audit, settings, integrations,
subscriptions, billing
```
