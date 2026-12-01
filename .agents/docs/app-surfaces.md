# App surfaces

The layout roots and route trees a customer can see. Walk this list before coding a
customer-visible change (CLAUDE.md "Customer-visible changes: whole app, one system"),
and use it as the manual QA checklist for one. A new layout root adds a row here in the
same PR.

A row is a **layout root** — a component that owns a distinct shell or absence of one —
not a page. Pages under the same root share whatever that root provides (or doesn't).

| # | Surface | Root component | What it wraps | Notes |
| --- | --- | --- | --- | --- |
| 1 | Organization shell | `src/layouts/OrganizationLayout.tsx` | Every `:organizationSlug/*` route below | Sandbox banner, org-switch spinner, `PendingOrganizationShell`, and its own `Forbidden`/`Error404` fallbacks sit above all of 2-5 |
| 2 | Main nav | `src/layouts/MainNavLayout/MainNavLayout.tsx` (`SideNavLayout`) | Home, analytics (`Analytics`, `AnalyticsV2`, `UsageBillableMetric`, `RevenueRecognition`, `RealtimeUsageOverview`, `RealtimeUsageBillableMetric`), customer/object/catalog/quote lists and details, dev-only design system, and `/admin/*` (reuses the same component) | Side nav + `MainHeader` |
| 3 | Settings nav | `src/layouts/SettingsNavLayout.tsx` | All `settingRoutes` | Side nav + `MainHeader`, same header component as #2 |
| 4 | Full-page forms | `src/components/layouts/CenteredPage.tsx` (no side nav) | Object/customer/quote/order creation and edit routes (`CreatePlan`, `CreateSubscription`, `CreateCustomer`, …) | Rendered directly under #1, skips #2/#3's nav entirely |
| 5 | Auth pages | No shared layout component — each page uses `Card`/`Page` from `~/styles/auth` | Login, SignUp, SelfServeSignUp, ResetPassword, ForgotPassword, VerifyEmail, CreateOrganization, Invitation, AgentClaim | Outside `:organizationSlug`; pre- or semi-authenticated, no tenant organization yet |
| 6 | Customer portal | `PortalInit` (`customerPortalRoutes`, own lazy bundle) | `CustomerPortalSections`, `UsagePage`, `WalletPage`, `CustomerInformationPage` | Its own org concept — the portal organization, never the tenant organization from #1-4 |
| 7 | Standalone error pages | `Error404` (`/404`, `*`), `Forbidden` (`/forbidden`) | — | Also rendered as fallback states inside #1, not only as top-level routes |
| 8 | Admin | `AdminGuard` behind #2's `SideNavLayout`, plus standalone `/admin/organizations/new` (no nav) | Admin organization list/detail/compare/audit-log | Its own "admin organization" concept, unrelated to the per-tenant organization |
