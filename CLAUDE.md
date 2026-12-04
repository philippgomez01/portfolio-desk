# Portfolio Desk: project rules

Public showcase repository. Everything here is in English and all data is fictional.

## Stack

Nuxt 4 (client-rendered UI + Nitro API), TypeScript, PostgreSQL, Prisma 7 with `@prisma/adapter-pg`, Zod, Pinia, Vitest. Azure infrastructure in Bicep.

## Rules

- **Figures are defined in SQL only.** Analytics live in the views of the hand-written migration. Never recompute NAV, returns or weights in TypeScript.
- **All analytical reads go through `server/utils/queries.ts`** with bound parameters. No string-built SQL, anywhere.
- **Every API route calls `requireUser`**, and every client route calls `assertClientAccess` before reading anything. Mutating routes also call `assertCanWrite`.
- **Sensitive actions call `audit()`.** Audit entries never contain portfolio figures, question text or secrets.
- **The model never writes SQL and never sees a client name.** It gets facts or tool results keyed by client code.
- **Model-written text passes `checkNarrative` before it is stored.**
- **Server utilities are imported explicitly** (relative imports), so they run unchanged under Vitest.
- **UI uses the components in `app/components/ui`.** They are a vendored subset of a shared component library (see `app/components/ui/README.md`): do not edit them here, and do not build raw buttons, inputs, tables or cards next to them. Tables use `<UiListTable>` with `useTableView` for sorting and filtering, and English texts from `TABLE_LABELS`.
- **Colours come only from `app/assets/css/ui-theme.css`.** No literal colours in components or pages.
- **Schema changes**: edit `schema.prisma`, run `pnpm db:migrate`. Views, constraints and triggers go in a hand-written migration (`prisma migrate dev --create-only`).
- Prisma CLI and client stay on the same major version (7).

## Commands

```bash
pnpm dev          # dev server
pnpm typecheck    # vue-tsc over app and server
pnpm test         # unit tests + SQL tests (needs TEST_DATABASE_URL)
pnpm db:migrate   # create and apply a migration
pnpm db:deploy    # apply existing migrations
pnpm db:seed      # reset and load demo data
```
