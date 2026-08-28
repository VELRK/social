# AI Business Commerce SaaS

Multi-tenant AI Business Operating Platform — CRM, commerce, payments, channels, and AI agent workflows for any business type.

## Architecture

```text
CHANNEL → CONVERSATION → AI → MCP → BUSINESS SERVICE → REPOSITORY → MySQL
```

See `.cursor/skills/ai-business-saas/` for the full master skill and architecture reference.

## Stack

- **Frontend:** Next.js 15 (App Router), TypeScript
- **Backend:** Node.js, Express, TypeScript
- **Database:** MySQL 8
- **Monorepo:** npm workspaces

## Project Structure

```text
apps/web          Next.js SaaS frontend
apps/api          Node.js REST API
packages/         Shared config, logger, types, validation, database
infrastructure/   Docker, SQL migrations
```

## Quick Start

### 1. Start MySQL

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

### 2. Configure environment

```bash
cp .env.example .env
```

### 3. Install dependencies

```bash
npm install
```

### 4. Run migrations

```bash
npm run build -w @ai-business-saas/database
npm run migrate
```

### 5. Start development servers

```bash
# Terminal 1 — API (port 4000)
npm run dev:api

# Terminal 2 — Web (port 3000)
npm run dev:web
```

Open [http://localhost:3000](http://localhost:3000) to sign up and access the dashboard.

## API Endpoints (Phase 1)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/health` | Health check |
| POST | `/api/v1/auth/signup` | Create tenant + owner user |
| POST | `/api/v1/auth/login` | Login |
| GET | `/api/v1/auth/me` | Current user + tenant |
| GET | `/api/v1/tenants` | Tenant details |
| GET | `/api/v1/users` | List tenant users |
| POST | `/api/v1/users` | Create user |
| GET | `/api/v1/roles` | List roles |
| POST | `/api/v1/roles` | Create role |

### CRM (Phase 2)

| Method | Path | Description |
|--------|------|-------------|
| GET/POST | `/api/v1/customers` | List / create customers |
| GET/PATCH | `/api/v1/customers/:id` | Get / update customer |
| GET/POST | `/api/v1/leads` | List / create leads |
| GET/PATCH | `/api/v1/leads/:id` | Get / update lead |
| GET/POST | `/api/v1/leads/sources` | Lead sources |
| GET/POST | `/api/v1/conversations` | List / create conversations |
| GET/PATCH | `/api/v1/conversations/:id` | Get / update conversation |
| GET/POST | `/api/v1/conversations/:id/messages` | Message history / send message |
| GET/POST | `/api/v1/tasks` | List / create tasks |
| PATCH | `/api/v1/tasks/:id` | Update task |
| GET/POST | `/api/v1/followups` | List / create follow-ups |
| PATCH | `/api/v1/followups/:id` | Update follow-up |

## Development Phases

| Phase | Status | Scope |
|-------|--------|-------|
| 1 | ✅ | Monorepo, auth, tenants, users/roles, migrations |
| 2 | ✅ | CRM: customers, leads, conversations, tasks, follow-ups |
| 3 | Pending | Commerce |
| 4 | Pending | Payments |
| 5 | Pending | Invoice + Shipping |
| 6 | Pending | AI Agent |
| 7 | Pending | MCP Server |
| 8 | Pending | Channels |
| 9 | Pending | Automation |
| 10 | Pending | External Connectors |

## Golden Rules

1. Every operation is tenant-scoped (`tenant_id` from auth, never from client).
2. MCP calls business services — never raw SQL.
3. AI never invents price, stock, payment status, or tracking numbers.
4. Payment success only from verified provider webhooks.
5. One platform, many industries — capabilities, not separate apps.
