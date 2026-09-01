# RBAC, modules, and identity

## Hierarchy

**Level 1 — SaaS Owner:** businesses, subscriptions, plans, platform settings, platform admins, feature flags, modules, permissions, billing, system reports, audit logs.

**Level 2 — Super Admin:** businesses, users, roles, permissions, modules, subscriptions, platform configuration, support. Access is configurable.

**Level 3 — Business Owner:** one tenant — profile, users, roles, permissions, products, categories, customers, orders, inventory, offers, reports, settings.

**Level 4 — Business Admin:** access depends on assigned permissions.

**Level 5 — Client / Staff:** only assigned modules/actions.

Do NOT hardcode `if (user.role === "admin")`.

Use:

```text
User
Role
Permission
RolePermission
UserRole
Module
ModuleAction
```

Permissions are action-based: `products.view`, `products.create`, `products.update`, `products.delete`, `products.export`, `products.import`, `products.approve`, `products.publish`.

Effective permission:

```text
User + Roles + Role Permissions = Effective Permissions
```

Support multiple roles per user in a tenant.

## Modules

SaaS Owner / Super Admin define modules.

```text
module_id, module_code, module_name, description, icon, route,
parent_module_id, sort_order, is_active
```

Catalog includes Dashboard, Products, Categories, Brands, Attributes, Inventory, Customers, Orders, Payments, Shipping, Coupons, Offers, Reviews, Reports, Users, Roles, Permissions, Notifications, Settings, Audit Logs, Subscriptions, Billing, Integrations.

## Module actions

Configurable per module. Examples:

- Products: View, Create, Update, Delete, Import, Export, Publish, Unpublish, Approve, Duplicate
- Orders: View, Create, Update, Cancel, Approve, Pack, Ship, Deliver, Refund, Export
- Users: View, Create, Update, Delete, Activate, Deactivate, Reset Password, Assign Role

## Custom role builder

Business Admin creates roles (example: Inventory Manager) via a permission matrix of modules × actions, then assigns the role to users. Optional branch/location later.

## Guards

Reusable NestJS guards. Do not duplicate authorization in every controller.

```text
JwtAuthGuard
TenantGuard
PermissionGuard
RoleGuard
```

```typescript
@RequirePermission('products.create')
```

## Seeded roles

```text
SAAS_OWNER
SUPER_ADMIN
BUSINESS_OWNER
BUSINESS_ADMIN
STAFF
```

Business Admin can create custom roles. System roles are not deletable.

## Default permission examples

```text
dashboard.view
products.view / create / update / delete / import / export
categories.view / create / update / delete
orders.view / create / update / cancel / refund / export
customers.view / create / update / delete
inventory.view / create / update / adjust
users.view / create / update / delete
roles.view / create / update / delete
reports.view / export
settings.view / update
```

Platform-only examples: `tenants.view`, `tenants.create`, `tenants.update`, `modules.view`, `modules.update`, `audit.view`, `subscriptions.view`.

## Auth

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- Refresh token rotation (family revoke on reuse)
- argon2 password hashing
- Login attempt protection and account lock
- Password reset
- Session/token revocation
- Never expose `password_hash`, refresh tokens, or secrets
