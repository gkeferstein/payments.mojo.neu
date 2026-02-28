# CLAUDE.md — payments.mojo

## Project Overview

Multi-tenant SaaS payment platform for German healthcare practitioners (MOJO Institut).
Handles orders, payments (Stripe Connect), invoicing (GoBD-compliant), DATEV export, and multi-channel integrations (WooCommerce, Terminal).

## Tech Stack

### Backend (root `/`)
- **Runtime:** Node.js 24, TypeScript, Express.js
- **Database:** PostgreSQL 15 via Knex.js (query builder, not ORM)
- **Auth:** Clerk organizations (JWT) + service API keys + tenant API keys
- **Payments:** Stripe Connect (Express accounts)
- **Package manager:** pnpm (v9)
- **Build:** `tsc` → `dist/`

### Frontend (`/frontend`)
- **Framework:** Next.js 15 (App Router)
- **Auth:** @clerk/nextjs
- **State:** React Query (@tanstack/react-query)
- **UI:** Tailwind CSS, Radix UI, shadcn/ui components
- **Charts:** Recharts
- **Package manager:** pnpm (v9)

## Quick Start

```bash
# Backend
docker compose -f docker-compose.local-db.yml up -d  # PostgreSQL
cp env.example .env                                    # Configure secrets
pnpm install
pnpm run migrate                                       # Run DB migrations
pnpm run dev                                           # http://localhost:3000

# Frontend
cd frontend
pnpm install
pnpm run dev                                           # http://localhost:3001
```

## Architecture

### Domain-Driven Design (Backend)

```
src/
├── api/
│   ├── middleware/          # Auth, RBAC, rate-limiting, idempotency
│   ├── v1/                  # REST API routes (22+ route groups)
│   └── internal/            # Internal endpoints (GDPR)
├── domains/                 # Business logic (DDD bounded contexts)
│   ├── order/               # Order lifecycle
│   ├── payment/             # Payment processing
│   ├── invoice/             # Invoicing, PDF, DATEV export
│   ├── customer/            # Customer management, GDPR
│   ├── tenant/              # Multi-tenancy, Stripe Connect
│   ├── checkout/            # Checkout sessions
│   ├── product/             # Product catalog
│   ├── stats/               # Analytics
│   ├── statement/           # Monthly statements
│   ├── ledger/              # Double-entry ledger
│   ├── waitlist/            # Pre-launch waitlist
│   ├── woocommerce/         # WooCommerce sync
│   ├── provider/            # Payment providers
│   └── tax/                 # Tax settings
├── adapters/                # External service adapters (Stripe)
├── infrastructure/          # Cross-cutting concerns
│   ├── database/            # Knex config, migrations, seeds
│   ├── logging/             # Winston structured logging
│   ├── audit/               # Audit trail
│   ├── auth/                # API key services, sessions
│   ├── config/              # Encryption, channel config
│   ├── notifications/       # Email (Resend)
│   └── cache/               # Redis + in-memory cache
├── types/                   # Shared TypeScript types
└── utils/                   # Helpers (ID generation, security, retry)
```

Each domain follows: `models/ → repositories/ → services/`

### Frontend Architecture

```
frontend/src/
├── app/                     # Next.js App Router pages
│   ├── (dashboard)/         # Authenticated dashboard pages
│   ├── (auth)/              # Auth pages (sign-in, sign-up)
│   └── (legal)/             # Legal pages (Impressum, AGB)
├── components/              # Shared UI components (shadcn/ui pattern)
│   └── ui/                  # Base components (Button, Card, etc.)
├── contexts/                # React contexts (AppContext, TenantContext)
├── hooks/                   # Custom hooks (useEntityQuery, useInvoices, etc.)
├── lib/                     # Utilities (api.ts, utils.ts)
└── types/                   # Frontend TypeScript types
```

## Key Patterns

### Multi-Tenancy
- Every DB query is scoped by `tenant_id` via middleware
- Clerk organizations map to tenants
- `(req as any).tenantId` set by `unified-auth.middleware.ts`
- Platform admins can access cross-tenant data via `isPlatformAdmin`

### Authentication Flow
1. Clerk JWT → `unified-auth.middleware.ts` validates token
2. Extracts user, org memberships → resolves `tenantId`
3. RBAC: `requireRole('admin')` guards sensitive routes
4. API keys: `x-api-key` header for service-to-service

### API Response Envelope
```typescript
// Success
{ success: true, data: T, meta?: { page, limit, total } }

// Error
{ success: false, error: { code: string, message: string } }
```

### React Query Hooks (Frontend)
Use `useEntityQuery<T>()` factory from `hooks/useEntityQuery.ts`:
```typescript
// Creates a tenant-isolated, auth-gated query
const { data, isLoading } = useEntityQuery<Order>({
  queryKey: 'orders',
  endpoint: 'orders',
});
```

### Stripe Connect
- Tenants have `stripe_connected_account_id`
- All Stripe calls use `{ stripeAccount: connectedAccountId }`
- Webhooks: `stripe.webhook.ts` handles Connect events

## Commands

### Backend
```bash
pnpm run dev              # Start with tsx watch (hot-reload)
pnpm run build            # TypeScript compile to dist/
pnpm run lint             # ESLint
pnpm run type-check       # tsc --noEmit
pnpm test                 # Jest unit tests
pnpm test -- --forceExit  # Tests (force exit for CI)
pnpm run migrate          # Run pending migrations
pnpm run migrate:rollback # Rollback last migration batch
```

### Frontend
```bash
cd frontend
pnpm run dev              # Next.js dev server (port 3001)
pnpm run build            # Production build
pnpm run lint             # ESLint (with jsx-a11y)
pnpm run type-check       # tsc --noEmit (moduleResolution: bundler)
pnpm test                 # Jest component tests
pnpm run test:e2e         # Playwright E2E tests
```

### Integration Tests
```bash
RUN_INTEGRATION_TESTS=true pnpm test  # Runs DB-dependent tests
```

## Environment Variables

Critical variables (see `env.example` for full list):
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` — PostgreSQL
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — Stripe
- `SERVICE_API_KEY` — Service-to-service auth
- `ENCRYPTION_KEY` — Sensitive data encryption
- `AUTH_API_URL`, `AUTH_INTERNAL_SECRET` — auth.mojo integration

## Database

- **ORM:** Knex.js (query builder)
- **Migrations:** `src/infrastructure/database/migrations/` (numbered `.ts` files)
- **Config:** `knexfile.js` (reads from env vars)
- **ID generation:** CUID2 via `createId()` from `src/utils/id.ts`
- **All tables** have `tenant_id` column for multi-tenancy

## Testing

- **Unit tests:** `tests/unit/` — Jest, mock dependencies
- **Integration tests:** `tests/integration/` — Gated by `RUN_INTEGRATION_TESTS`
- **Contract tests:** `tests/contract/` — API shape validation for all 22+ route groups
- **Smoke tests:** `tests/smoke.test.ts` — Basic endpoint reachability
- **Frontend tests:** `frontend/src/**/__tests__/` — React Testing Library
- **E2E tests:** `frontend/tests/e2e/` — Playwright

## CI/CD

- **PR Pipeline:** `.github/workflows/ci-pr.yml` — lint, type-check, test, build (backend + frontend)
- **Main Pipeline:** `.github/workflows/ci-main.yml` — full validation + deploy staging
- **Production:** `.github/workflows/production.yml` — manual trigger only
- Pre-commit hooks via Husky + lint-staged

## Important Conventions

1. **Language:** Code in English, docs/comments may be German
2. **IDs:** Always use `createId()` (CUID2), never UUID
3. **Tenant isolation:** Never query without `tenant_id` filter
4. **Error handling:** Use `{ success: false, error: { code, message } }` envelope
5. **Logging:** Use `logger` from `infrastructure/logging/logger.ts`, never `console.log`
6. **Sensitive data:** Use `sanitizeData()` before logging request bodies
7. **Date formatting:** Always use `de-DE` locale for German healthcare audience
8. **Currency:** Always default to EUR, use `formatCurrency()` from `frontend/src/lib/utils.ts`
9. **Auth middleware order:** `authenticate` → `requireRole()` → controller
10. **API versioning:** All routes under `/api/v1/`
