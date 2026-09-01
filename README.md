# Ecommerce SaaS

Multi-tenant Ecommerce SaaS: NestJS API + Next.js admin + Prisma + MySQL.

Multiple businesses operate independently in one application. Tenant isolation and RBAC are mandatory. Never trust `tenant_id` from the client.

## Current status

| Phase | Scope | Status |
| --- | --- | --- |
| 01 | Auth, tenants, users, RBAC, audit | Done |
| 02 | Catalog, variants, media, inventory | Done |
| 03 | Customers, cart, orders, payments, shipping, coupons | Done |
| 04 | Plans, subscriptions, invoices, feature flags, onboarding | Done |
| 05 | Notifications, queues, webhooks | Skipped for now |
| 06 | Admin UI kit, dashboards, reports, settings, responsive shell | Done |
| 07 | Health, logging, Docker, backup/deploy docs, extra tests | Done |

## Stack

| Layer | Technology |
| --- | --- |
| API | NestJS, TypeScript, REST `/api/v1` |
| Data | MySQL / MariaDB, Prisma |
| Auth | JWT access + rotating refresh tokens, argon2 |
| Cache | Redis (optional locally) |
| Web | Next.js App Router, TypeScript, Lucide icons |

## Local setup

1. Copy `.env.example` values into `apps/api/.env` and `apps/web/.env.local`.
2. MariaDB/MySQL running locally; create database `ecomm` (utf8mb4).
3. Redis on `127.0.0.1:6379` is optional for login; used for cache later.

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev:api
npm run dev:web
```

Seeded accounts (change in production):

| Role | Email | Password | Tenant |
| --- | --- | --- | --- |
| SaaS Owner | owner@ecomm.local | ChangeMe!Owner1 | platform |
| Business Owner | owner@demo.local | ChangeMe!Demo1 | demo |

- API: http://localhost:4000/api/v1
- Swagger: http://localhost:4000/docs
- Admin: http://localhost:3001
- Health: http://localhost:4000/api/v1/health
- Ready: http://localhost:4000/api/v1/health/ready

## Docker

See [docs/deployment.md](docs/deployment.md). Backups: [docs/backup.md](docs/backup.md).

```bash
docker compose up --build
```

## Architecture

See `.cursor/skills/ecommerce-saas/SKILL.md`.
