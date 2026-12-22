// ***********************************************************
// This example support/e2e.ts is processed and
// loaded automatically before your test files.
// ***********************************************************
import { AUTH_TOKEN_LS_KEY } from '~/core/apolloClient/reactiveVars/authTokenVar'
import { NEVER_SLUG_PREFIXES } from '~/core/router/slugPrefixes'
import { SIGNUP_SUBMIT_BUTTON_TEST_ID } from '~/pages/auth/signUpTestIds'

import { collectAppCoverage } from './coverage'
import { userEmail, userPassword } from './reusableConstants'
import { type E2eOrg, getApiUrl } from './seed'

/**
 * Paths that `cy.visitApp()` should not prefix with an organization slug.
 * Includes app routes and auth pages opened directly by Cypress.
 */
const PUBLIC_PATHS = [...NEVER_SLUG_PREFIXES, '/sign-up', '/password-reset', '/forgot-password']

/**
 * Regex matching the first authenticated URL after login/signup.
 * `Home.tsx` redirects to `/${slug}/customers` or `/${slug}/analytics`
 * depending on the user's permissions.
 */
const POST_AUTH_URL_RE = /\/[^/]+\/(customers|analytics)/

// localforage's default database, where `cachePersistor.ts` stores the Apollo cache.
const PERSISTED_APOLLO_CACHE_DB_NAME = 'localforage'

/**
 * Module-scoped premium flag for the logged-in org, read by `cy.getIsPremium()`
 * and the `cy.whenPremium()` / `cy.whenNotPremium()` branch helpers.
 *
 * Why this exists: CI enables premium by booting the API with the
 * `LAGO_LICENSE` secret, but GitHub does not expose secrets to `pull_request`
 * runs from forks — so community/fork PRs run against a NON-premium org. A spec
 * that unconditionally clicks a premium-gated control gets the
 * `PremiumWarningDialog` (not the real input) and times out on forks while
 * passing internally. Specs must branch premium-gated steps via the helpers
 * below so fork CI stays green regardless of license.
 */
let capturedIsPremium: boolean | undefined

/**
 * Reads `currentUser.premium` straight from the GraphQL API with the stored
 * auth token and stores it for later `cy.getIsPremium()` reads.
 *
 * Uses `cy.request` (a direct server-side call) rather than intercepting the
 * app's `getCurrentUserInfos` query: that query is `cache-first` and the app
 * persists its Apollo cache to IndexedDB, so on the 2nd+ login within a spec it
 * is served from cache and never hits the network — an intercept+wait would
 * hang. A direct request is cache-independent and always returns fresh premium.
 * Same API as the seed helpers (`getApiUrl`); `currentUser` is
 * user-scoped so only the Bearer token (no org header) is required.
 */
const captureIsPremium = (): void => {
  cy.window({ log: false }).then((win) => {
    const token = win.localStorage.getItem(AUTH_TOKEN_LS_KEY)
    const apiUrl = getApiUrl()

    if (!token) {
      capturedIsPremium = false

      return
    }

    cy.request({
      method: 'POST',
      url: `${apiUrl}/graphql`,
      headers: { authorization: `Bearer ${token}` },
      body: {
        operationName: 'e2eGetIsPremium',
        query: 'query e2eGetIsPremium { currentUser { id premium } }',
      },
      log: false,
    }).then((res) => {
      capturedIsPremium = Boolean(res.body?.data?.currentUser?.premium)
    })
  })
}

/**
 * Module-scoped org slug captured by `cy.login()` / `cy.signup()` and read
 * by `cy.visitApp()`. Preferred over `Cypress.env('orgSlug', value)` because
 * Cypress deprecated the 2-arg setter overload. Module-scoped state is
 * fine here: Cypress loads this support file once per spec run, and tests
 * that need a different slug re-login/signup (both re-capture).
 */
let capturedOrgSlug: string | undefined

// Written to localStorage before the app boots, so a `cy.useOrg()` spec skips the login form.
let orgSessionToken: string | undefined

/**
 * Extracts the org slug from the current URL and stores it for subsequent
 * `cy.visitApp()` calls in the same spec.
 */
const captureOrgSlugFromUrl = (): void => {
  cy.url()
    .should('match', POST_AUTH_URL_RE)
    .then((url) => {
      const slug = new URL(url).pathname.split('/')[1]

      if (!slug) throw new Error(`Could not extract org slug from URL: ${url}`)
      capturedOrgSlug = slug
    })
}

Cypress.Commands.add('login', (email = userEmail, password = userPassword) => {
  cy.visit('/login')
  cy.get('input[name="email"]').type(email)
  cy.get('input[name="password"]').type(password)
  cy.get('[data-test="submit"]').click()
  orgSessionToken = undefined
  captureOrgSlugFromUrl()
  captureIsPremium()
})

Cypress.Commands.add('logout', () => {
  cy.get('[data-test="side-nav-user-infos"]').click()
  cy.get('[data-test="side-nav-logout"]').click()
  cy.url().should('include', '/login')
  // Clear the captured slug + premium — subsequent login/signup must re-capture.
  capturedOrgSlug = undefined
  capturedIsPremium = undefined
  orgSessionToken = undefined
})

Cypress.Commands.add(
  'signup',
  ({
    organizationName,
    email,
    password,
  }: {
    organizationName: string
    email: string
    password: string
  }) => {
    cy.visit('sign-up')
    cy.get('input[name="organizationName"]').type(organizationName)
    cy.get('input[name="email"]').type(email)
    cy.get('input[name="password"]').type(password)
    cy.get(`[data-test="${SIGNUP_SUBMIT_BUTTON_TEST_ID}"]`).click()
    orgSessionToken = undefined
    captureOrgSlugFromUrl()
    captureIsPremium()
  },
)

Cypress.Commands.add('useOrg', (org: E2eOrg) => {
  capturedOrgSlug = org.slug
  capturedIsPremium = org.isPremium
  orgSessionToken = org.token
})

/**
 * Yields the running org's premium state captured during login/signup.
 * Defaults to `false` if login/signup hasn't run (fail-safe: treat as the
 * more constrained non-premium path).
 */
Cypress.Commands.add('getIsPremium', () => {
  return cy.wrap(capturedIsPremium ?? false, { log: false })
})

/**
 * Runs `fn` only when the org is premium. Use to wrap e2e steps that click a
 * premium-gated control (which otherwise opens the `PremiumWarningDialog` on
 * non-premium / fork CI). Pair with `cy.whenNotPremium()` to assert the gate.
 */
Cypress.Commands.add('whenPremium', (fn: () => void) => {
  cy.getIsPremium().then((isPremium) => {
    if (isPremium) {
      fn()
    }
  })
})

/**
 * Runs `fn` only when the org is NOT premium (e.g. to assert the premium gate /
 * `PremiumWarningDialog` is shown instead of the premium control).
 */
Cypress.Commands.add('whenNotPremium', (fn: () => void) => {
  cy.getIsPremium().then((isPremium) => {
    if (!isPremium) {
      fn()
    }
  })
})

/**
 * Slug-aware wrapper around `cy.visit()`. Prepends `/${orgSlug}` to any
 * absolute authenticated path so spec files can keep writing
 * `cy.visitApp('/customers')` while the actual navigation targets
 * `/${slug}/customers`. Public paths (login/signup/invitation/…) pass
 * through unchanged.
 *
 * Requires `cy.useOrg()`, `cy.login()` or `cy.signup()` to have been called first so
 * the slug is available.
 */
Cypress.Commands.add('visitApp', (path: string) => {
  const isPublic = PUBLIC_PATHS.some((p) => path.startsWith(p))

  if (isPublic) {
    return cy.visit(path)
  }

  if (!capturedOrgSlug) {
    throw new Error(
      `cy.visitApp('${path}') called without a captured org slug. Call cy.useOrg(), cy.login() or cy.signup() first.`,
    )
  }

  const normalized = path.startsWith('/') ? path : `/${path}`

  return cy.visit(`/${capturedOrgSlug}${normalized}`, {
    onBeforeLoad: (win) => {
      if (orgSessionToken && !win.localStorage.getItem(AUTH_TOKEN_LS_KEY)) {
        // Test isolation keeps IndexedDB, so the previous test's persisted Apollo cache would
        // restore with stale records. A real login starts without it.
        win.indexedDB.deleteDatabase(PERSISTED_APOLLO_CACHE_DB_NAME)
        win.localStorage.setItem(AUTH_TOKEN_LS_KEY, orgSessionToken)
      }
    },
  })
})

collectAppCoverage()

// https://docs.cypress.io/api/cypress-api/custom-commands#Overwrite-type-command
// @ts-expect-error custom command
Cypress.Commands.overwrite('type', (originalFn, element, text, options) => {
  // @ts-expect-error custom options
  return originalFn(element, text, { ...options, delay: 0 })
})

beforeEach(() => {
  // Allow access to broswer's clipboard api
  Cypress.automation('remote:debugger:protocol', {
    command: 'Browser.grantPermissions',
    params: {
      permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
      origin: window.location.origin,
    },
  })
})
