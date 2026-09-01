# Deployment

Multi-tenant Ecommerce SaaS: NestJS API (`apps/api`) and Next.js admin (`apps/web`).

## Prerequisites

- Node 22+
- MySQL 8 / MariaDB with utf8mb4 database `ecomm`
- Redis (optional locally; recommended in production)
- Copy `.env.example` to `apps/api/.env` and `apps/web/.env.local`

## Local (without Docker)

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev:api
npm run dev:web
```

- API: http://localhost:4000/api/v1
- Swagger: http://localhost:4000/docs
- Admin: http://localhost:3001

## Docker Compose

```bash
docker compose up --build
```

Run migrations once against the compose database:

```bash
docker compose exec api npx prisma migrate deploy
docker compose exec api npx prisma db seed
```

Set production secrets before exposing the stack. Default JWT values in compose are placeholders.

## Production checklist

1. Unique `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (long random strings).
2. `WEB_ORIGIN` is the exact admin origin(s), comma-separated.
3. `NEXT_PUBLIC_API_URL` is the public API URL, baked into the web image at build time.
4. TLS in front of API and admin (reverse proxy).
5. Helmet, CORS, ValidationPipe, and throttling are already enabled in `apps/api/src/main.ts`.
6. `GET /api/v1/health` is liveness; `GET /api/v1/health/ready` checks MySQL (Redis is optional).
7. Structured request logs include `request_id`, `user_id`, `tenant_id`, route, method, status, duration. Do not log passwords or tokens.
8. Backups: see [backup.md](backup.md).

## Process model

| Process | Command | Port |
| --- | --- | --- |
| API | `node dist/main.js` from `apps/api` | 4000 |
| Admin | `next start --port 3001` | 3001 |
| MySQL | managed | 3306 |
| Redis | managed | 6379 |

Do not run Prisma migrate from a public internet-facing admin action. Apply migrations in the release pipeline.
