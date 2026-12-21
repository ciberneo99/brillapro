# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

BrillaPro: multi-tenant SaaS CRM for residential/commercial cleaning companies (customers, quotes, jobs, recurring schedules, invoices, expenses, inventory, bank statements, reports). Bilingual EN/ES. Project docs (in Spanish) live in `docs/` (ARCHITECTURE, DATABASE, DEVELOPMENT_PLAN) and `README.md`.

**Next.js 16 with breaking changes** (see `AGENTS.md`): read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code. Note it uses `src/proxy.ts` (not `middleware.ts`) for the session refresh.

## Commands

```
npm run dev            # next dev on port 3200 (not 3000)
npm run build
npm run lint
npm run typecheck
npm test               # vitest unit tests (excludes tests/rls)
npx vitest run tests/unit/jobs.test.ts            # single test file
npx vitest run tests/unit/jobs.test.ts -t "name"  # single test by name
npm run test:rls       # tenant-isolation tests against the REAL dev DB (needs DATABASE_URL); they create/delete their own data — dev DB only
npm run db:migrate     # applies pending db/migrations/*.sql in order, once each (tracked in public.schema_migrations)
npm run admin:grant    # make a user platform super_admin
npm run e2e            # Playwright against :3200 (starts dev server if not running)
```

Setup needs `.env.local` (copy `.env.example`): Supabase URL/anon key, `DATABASE_URL` (Session pooler; migrations and RLS tests only), `NEXT_PUBLIC_APP_URL=http://localhost:3200`. `ANTHROPIC_API_KEY` (receipt reading) and Turnstile keys are optional.

## Architecture

- **Data access = Supabase under the user's JWT, with RLS.** There is no ORM. Server code uses `createClient()` from `src/lib/supabase/server.ts`; the DB is the real enforcement layer. `DATABASE_URL`/`postgres` is only for migrations, scripts and RLS tests. `service_role` is reserved for an isolated admin/webhook module.
- **Schema lives in hand-written SQL** (`db/migrations/NNNN_*.sql`, sequential; never edit an applied migration — add a new one). Atomic/business operations (totals, status changes, `record_payment`, `duplicate_*`, `generate_recurring_jobs`, `set_job_status`, …) are Postgres functions (often SECURITY DEFINER) called via `supabase.rpc`; totals come from SQL functions/views (`invoice_totals`, `invoices_overview`, `quote_totals`). Money is integer cents. Tenant-scoped tables have `tenant_id NOT NULL` and composite FKs `(tenant_id, id)`.
- **Tenancy/auth:** `getAppContext()`/`requireContext()` in `src/lib/session.ts` resolve user → active membership → tenant, role, settings, plan. The tenant never comes from the browser. Pages call `requireContext()`; the `(app)` layout filters the nav by role.
- **Two permission layers:** `src/lib/permissions.ts` (role × `resource:action` matrix, e.g. `can(ctx.role, "jobs:write")`, checked in every server action) and RLS as the second barrier. Roles: owner, admin, manager, office_staff, employee (sees only assigned jobs, enforced in RLS too), accountant (read-only). Platform `super_admin` is separate (`/admin`). When adding a resource/action, update the matrix, the nav (`src/lib/navigation.ts`) and RLS.
- **Feature modules:** `src/modules/<domain>/{actions.ts,queries.ts,schema.ts,...}` — `actions.ts` (`"use server"`, guard → Zod parse via `schema.ts` → supabase → `revalidatePath`/`redirect` with `?error=` / success query flags), `queries.ts` (`server-only` reads). Routes in `src/app/(app)/<domain>` are thin RSC pages plus route handlers for PDF/CSV exports (`@react-pdf/renderer`, externalized in `next.config.ts`). Route groups: `(auth)`, `(app)`, `admin`, public `request/[slug]` (customer request form, optional Turnstile captcha), `privacy`, `terms`.
- **i18n:** next-intl without locale URL prefixes; locale = cookie (synced with `profiles.locale`) → Accept-Language → default (`src/i18n/request.ts`). All UI strings go in **both** `messages/en.json` and `messages/es.json`; `tests/unit/i18n.test.ts` fails on missing keys. Document (PDF/email) language is independent (`tenant_settings.doc_locale`).
- **Plans/limits:** `starter`/`pro`/trial plans with `max_users`/`max_customers` enforced by DB triggers (`src/lib/plans.ts`, migration 0027), not only in the UI.
- **Tests:** unit tests in `tests/unit` (pure logic), RLS tests in `tests/rls` (run inside rolled-back transactions as different JWT subjects, skipped when `DATABASE_URL` is unset), Playwright in `e2e/`.

## Conventions

- Conventional Commits (`feat(scope):`, `fix(scope):`); branches `feat/ fix/ chore/`; no pushing or connecting external accounts without explicit authorization.
- Path alias `@/` → `src/`.
