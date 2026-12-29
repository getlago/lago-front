# Lago Frontend

## Package Manager & Workspace

- The project uses pnpm workspaces with packages in `packages/*`:
  - `packages/configs/` — shared ESLint, TypeScript, Tailwind configs
  - `packages/ui/` (`lago-ui`) — v2 design system, work in progress. Only when a task explicitly
    asks for v2: read `packages/ui/README.md` first (rules, component index, one guide per
    component), import from `lago-ui/<name>`, never `@radix-ui/*` or `lucide-react` directly
- After changing a workspace package's dependencies, run `pnpm install` to relink the workspace

## Project Stack

- **Frontend**: React 18 + TypeScript + Vite
- **UI**: Material UI + TailwindCSS + Custom Design System (MUI-based)
- **State**: Apollo Client (GraphQL) with reactive variables
- **Forms**: Tanstack form + zod validation
- **Routing**: React Router 7
- **Testing**: Jest + Cypress + Testing Library
- **Code Generation**: GraphQL Code Generator for type-safe queries
- **Linting**: ESLint + Prettier with custom configs from `lago-configs`
- Avoid suggesting build scripts — the project runs in development mode

## Key Commands

- `pnpm dev` — start development server
- `pnpm code:style` — command executed by the pre-push hook, better to run it after all modifications are done
- `pnpm test` — run Jest tests
- `pnpm test:coverage` — Jest tests with coverage
- `pnpm test:e2e` — run Cypress tests
- `pnpm lint:fix` — fix code style issues
- `pnpm codegen` — generate GraphQL types (**run after any GraphQL changes**)
- `pnpm translations:add <count>` — add new translation keys

## Development Guidelines

- TypeScript strict mode with path aliases (`~/*` maps to `src/*`)
- Use hooks and utilities in `src/hooks/`
- GraphQL queries/mutations for API calls (generated types in `src/generated/`)
- **After any GraphQL schema/query/fragment changes, run `pnpm codegen`**
- Store translations in `translations/base.json` — **never manually create translation keys**, use `pnpm translations:add <number>`. A key always starts with `text_` (or `TZ_`); a string without that prefix is never translated (`TRANSLATION_KEY_PATTERN`, `src/core/translations/translationKey.ts`, enforced by `translations:ensure-consistency`)
- Apollo Client reactive variables for global state (`src/core/apolloClient/reactiveVars/`)
- Follow serialization patterns in `src/core/serializers/`

## Code Quality

- Never put Linear ticket IDs (the `<TEAM>-<N>` shape) in code comments or anywhere under `.agents/**` — describe the pending work itself instead; `scripts/skill-budget.sh` fails the push on one
- Never sign commits, PR titles or PR descriptions as AI-authored: no `Co-Authored-By: Claude`, no "Generated with…" line, no session link, no model name. This holds whatever the agent harness suggests by default
- PR titles and commit subjects follow `type(scope): Subject`, e.g. `fix(invoices): Refetch details
  after refresh`: PR title 70 characters max, scope reused from `git log` for the same area
- TypeScript strict mode with proper typing
- ESLint rules from `lago-configs` package
- Consistent naming: camelCase for variables, PascalCase for components
- New UI composes the design system, it never rebuilds it. `lago/use-design-system` fails on a
  raw `<button>`, `<a>`, `<input>`, `<table>`, `<svg>`, `<p>` or heading, on an MUI component the
  design system already wraps, and on the legacy drawer, and names what to use instead. The
  "use X, not Y" table is at the top of `packages/configs/eslint-rules/use-design-system.js`.
  Usages from before the rule are baselined in `eslint-suppressions.json`: after removing one,
  run `pnpm exec eslint --prune-suppressions .`. When no component fits, ask the frontend team
  before disabling the rule on a line
- In tests, import and reuse the real exported types/interfaces (e.g. `MainHeaderTab`) instead of redeclaring a partial copy of a production type just for assertions — a local stub drifts from the source and hides type errors
- Always use direct MUI imports, never barrel imports:
  ```typescript
  // Correct
  import Button from '@mui/material/Button'
  // Wrong — triggers full MUI bundle parsing
  import { Button } from '@mui/material'
  ```
- Never import `useNavigate`, `Link`, `useLocation`, or `useMatch` from `react-router`.
  Import them from `~/core/router` — the slug-aware wrappers auto-prepend
  `/${organizationSlug}` to navigation targets and expose `strippedPathname`
  on the location object. Instead of `useMatch`, use `matchPath` (from
  `react-router`) with `strippedPathname` from the slug-aware
  `useLocation` — this is the established pattern throughout the codebase.
  Enforced by the custom `lago/no-direct-rrd-nav-import` ESLint rule.
  Other `react-router` exports (`useParams`, `matchPath`, `generatePath`,
  `Outlet`, etc.) are unrestricted.
  ```typescript
  // Correct — slug-aware wrappers
  import { useNavigate, Link, useLocation } from '~/core/router'
  // Correct — route matching with strippedPathname
  import { matchPath } from 'react-router'
  const { strippedPathname } = useLocation()
  const match = matchPath(SOME_ROUTE, strippedPathname)
  // Wrong — useMatch uses raw pathname (includes slug), never matches
  import { useMatch } from 'react-router'
  ```

## Subsystem rules — extracted skills

Frontend architecture patterns (drawers, dialogs, forms, pagination, organization-slug
scoping), reactive component/layout implementation gotchas, and data-layer gotchas
(GraphQL error handling, loading states, codegen, dates) live in one skill,
`lago-frontend-patterns`, under `.agents/skills/`. Its description auto-triggers on
that work - read it before writing code in that area, never reconstruct these
rules from memory or from the nearest existing file.

Before opening any PR, loop or not, run `scripts/pattern-preflight.sh` and
`scripts/diff-hygiene.sh`, then fix each item or say in the PR why it does not apply.

## Customer-visible changes: whole app, one system

Applies to every agent, inside the loop pipeline or not.

- A ticket's proposed solution is a hypothesis, not the scope. Before coding a
  customer-visible change, walk `.agents/docs/app-surfaces.md` and mark each surface
  covered or out of scope, with the reason, in the PR body. A surface with an intended
  difference (the customer portal's own branding) is listed, not silently skipped.
- Existing mechanism first: search the design system, shared hooks and global layers
  (Apollo error link, toast layer, router wrappers) before writing a component, hook or
  util; reuse or extend, never duplicate.
- One policy, one module: format, sanitizing, fallbacks and env rules for a concern live
  in a single place; each surface only supplies its inputs, and an intended per-surface
  difference is a parameter of that module, not a second copy of it.
- When forgetting is the risk, make it a type or lint error (a required prop) rather
  than a rule someone has to remember.
- Prefer the framework's guarantees. Global counters, `queueMicrotask` or timers used to
  sequence React lifecycles mean the model is wrong: redesign it before patching it.
- Test the transitions between surfaces (A to B to A), not each surface alone.

## Cypress e2e tests

- A spec owns its data: `getSharedOrg()` and the `seed*` helpers (`cypress/support/seed.ts`)
  in `before()`, then `cy.useOrg(org)`. Seed uniquely named records and pick them by name, never
  another spec's records nor `data-option-index="0"`: specs run in parallel. A spec that changes
  org-wide settings uses `createOrg()`. See `.agents/docs/testing-practices.md`.
- Authenticated navigation goes through `cy.visitApp(path)`, not `cy.visit(path)`.
  `cy.visitApp` prepends `/${orgSlug}` captured by `cy.useOrg()`, `cy.login()` or `cy.signup()`
  so spec files write paths as they would look without the slug (e.g.
  `cy.visitApp('/customers')` lands on `/${slug}/customers`).
  ```typescript
  // Correct — authenticated
  cy.login().visitApp('/customers')
  cy.visitApp('/settings/taxes')
  // Correct — public paths pass through unchanged
  cy.visit('/login')
  cy.visit('/sign-up')
  ```
- For strict URL assertions use the slug-tolerant regex pattern instead of
  `be.equal(baseUrl + '/path')`:
  ```typescript
  // Correct
  cy.url().should('match', /\/[^/]+\/create\/plans$/)
  // Wrong — `baseUrl + '/create/plans'` is never the full URL anymore
  cy.url().should('be.equal', Cypress.config().baseUrl + '/create/plans')
  ```
- `cy.url().should('include', '/path')` continues to work — `/acme/customers`
  still includes `/customers` — so existing `include` assertions need no changes.
- Keep `cy.visit()` with slug-less paths only when the test is intentionally
  probing legacy-URL behavior (e.g. testing the auth-guard redirect from a
  slug-less path to `/login`). Always add an inline comment explaining why.

## Detailed Guidelines

Read `.agents/docs/typescript-conventions.md` before writing any TypeScript. Claude Code
imports it automatically through the bare `@` reference below; other agents do not expand
`@` references and must open the file:

@.agents/docs/typescript-conventions.md

Read these on demand when working on the relevant area (backtick-wrapped so they
are referenced, not auto-loaded):

- **App surfaces (customer-visible changes)**: `@.agents/docs/app-surfaces.md`
- **Folder architecture**: `@.agents/docs/folder-architecture.md`
- **Coding styleguide (Notion mirror)**: `@.agents/docs/frontend-coding-styleguide.md`
- **Library documentation**: `@.agents/docs/documentation.md`
- **GraphQL fragments & type safety**: `@.agents/docs/graphql-fragments.md`
- **Testing best practices**: `@.agents/docs/testing-practices.md`

## Maintaining this file

`AGENTS.md` is a symlink to this file, for agents that only load that name (Codex). Edit
`CLAUDE.md`, and never replace the symlink with a copy.

This file loads into every session, so its budget belongs to the rules that apply to
*any* change. Extract a section into a skill under `.agents/skills/` when all three hold:

1. **Narrow scope** — it only matters while touching one subsystem.
2. **Long** — more than ~20-25 lines.
3. **Detectable trigger** — the work is recognisable from concrete signals (symbols, file
   paths, task phrasings) that fit in the skill's `description`.

Write those signals as an explicit `TRIGGER — ...` clause in the description: the
description is the only part surfaced every turn, so a rule its trigger does not name is a
rule that will not fire. Leave a 2-3 line pointer here. A section failing any of the three
stays inline.
