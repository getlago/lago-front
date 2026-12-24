## Testing Best Practices

### Using `data-test` Attributes with Constants

Any `data-test` value a test references must be an exported `*_TEST_ID` constant, **and** that constant's value must be a semantic kebab-case string. Those are two separate requirements and both are mandatory: meeting one does not excuse the other.

1. **The indirection** - the string lives in an exported constant, applied in the component and imported in the test. Never an inline literal on either side.
2. **The value itself** - a hand-written kebab-case string like `'default-badge'`. Never a translation key from `translations/base.json` (`text_1744...`), never translated copy, never a `translate()` call.

`export const DEFAULT_BADGE_TEST_ID = 'text_17440321235444hcxi31f8j6'` satisfies half 1 and still breaks the rule.

An element rendering translated copy is not exempt from either half: it gets its own `data-test` carrying its own constant. A translation key is not a test id, and a test never queries by one.

This keeps tests green when copy changes but the logic under test does not.

**Pattern to Follow**:

1. **Export test ID constants from the component file**:
   - Define constants with the naming pattern: `{COMPONENT_NAME}_TEST_ID` or `{ELEMENT_DESCRIPTION}_TEST_ID`
   - Use kebab-case for the constant value (e.g., `'default-badge'`, `'overdue-invoices-alert'`)

2. **Use the constant in the component**:
   - Apply the constant to the `data-test` attribute: `data-test={CONSTANT_NAME}`

3. **Import and use the constant in tests**:
   - Import the constant from the component file
   - Use it with `getByTestId()` or `queryByTestId()` from Testing Library

4. **Never derive the test id from i18n** - not the translation key, not the translated string. The constant's value is written by hand and owes nothing to `translations/base.json`

**Example**:

```tsx
// ❌ Bad - Hardcoded string in component
export const PaymentMethodDetailsCell = ({ item }: Props): JSX.Element => {
  return (
    <Chip data-test="default-badge" label="Default" />
  )
}

// ❌ Bad - Hardcoded string in test
import { PaymentMethodDetailsCell } from '../PaymentMethodDetailsCell'

it('displays default badge', () => {
  render(<PaymentMethodDetailsCell item={paymentMethod} />)
  const badge = screen.getByTestId('default-badge') // Hardcoded string
  expect(badge).toBeInTheDocument()
})

// ❌ Bad - Translation key used as the test id
export const PaymentMethodDetailsCell = ({ item }: Props): JSX.Element => {
  return <Chip data-test="text_17440321235444hcxi31f8j6" label={translate('text_17440321235444hcxi31f8j6')} />
}

it('displays default badge', () => {
  render(<PaymentMethodDetailsCell item={paymentMethod} />)
  const badge = screen.getByTestId('text_17440321235444hcxi31f8j6')
  expect(badge).toBeInTheDocument()
})

// ❌ Bad - Exported const, but its value is a translation key. Still wrong.
export const DEFAULT_BADGE_TEST_ID = 'text_17440321235444hcxi31f8j6'

// ❌ Bad - Test id computed from i18n
<Chip data-test={translate('text_17440321235444hcxi31f8j6')} label="Default" />

// ✅ Good - Exported constant; the translated copy has nothing to do with the test id
export const DEFAULT_BADGE_TEST_ID = 'default-badge'

export const PaymentMethodDetailsCell = ({ item }: Props): JSX.Element => {
  return (
    <Chip data-test={DEFAULT_BADGE_TEST_ID} label={translate('text_17440321235444hcxi31f8j6')} />
  )
}

// ✅ Good - Constant imported and used in test
import {
  DEFAULT_BADGE_TEST_ID,
  PaymentMethodDetailsCell,
} from '../PaymentMethodDetailsCell'

it('displays default badge', () => {
  render(<PaymentMethodDetailsCell item={paymentMethod} />)
  const badge = screen.getByTestId(DEFAULT_BADGE_TEST_ID)
  expect(badge).toBeInTheDocument()
})
```

**Why**:

- **Hardcoded strings**: Prone to typos, difficult to refactor, no type safety
- **Translation keys**: Couple the test to i18n. Reword the copy or re-mint the key and the test breaks while the logic it covers never moved. `pnpm translations:add` produces opaque ids too, so `getByTestId('text_1744...')` says nothing about what is being queried.
- There is no "strictly necessary" exception. An existing test id that is a translation key is a reason to replace it, not a precedent to copy.

**Benefits**:

- Type safety, easier refactoring, consistency, and semantic clarity

**Note**: The project is configured to use `data-test` as the test ID attribute (configured in `src/test-utils.tsx`), so always use `data-test` instead of `data-testid`.

### Real-World Example: InvoiceDetailsTable

Here's a complete example from the codebase showing proper use of test ID constants:

**Component file** (`src/components/invoices/details/InvoiceDetailsTable.tsx`):

```tsx
// Test ID constants exported after imports
export const INVOICE_DETAILS_TABLE_SUBSCRIPTION_TEST_ID = 'invoice-details-subscription-table'
export const INVOICE_DETAILS_TABLE_ADD_FEE_BUTTON_TEST_ID = 'invoice-details-add-fee-button'

export const InvoiceDetailsTable = memo(({ invoice, ... }) => {
  return (
    <table
      key={`subscription-${subscriptionId}`}
      data-test={INVOICE_DETAILS_TABLE_SUBSCRIPTION_TEST_ID}
    >
      <tbody>
        {/* ... */}
        {showAddNewFeeButton && (
          <tr>
            <td>
              <Button
                data-test={INVOICE_DETAILS_TABLE_ADD_FEE_BUTTON_TEST_ID}
                onClick={addNewFeeOnClick}
              >
                Add fee
              </Button>
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
})
```

**Test file** (`src/components/invoices/details/__tests__/InvoiceDetailsTable.integration.test.tsx`):

```tsx
import {
  INVOICE_DETAILS_TABLE_ADD_FEE_BUTTON_TEST_ID,
  INVOICE_DETAILS_TABLE_SUBSCRIPTION_TEST_ID,
  InvoiceDetailsTable,
} from '~/components/invoices/details/InvoiceDetailsTable'

describe('InvoiceDetailsTable', () => {
  it('should render subscription table with correct data-test attribute', () => {
    render(<InvoiceDetailsTable invoice={mockInvoice} />)

    // Using the constant instead of hardcoded string
    const subscriptionTable = screen.getByTestId(INVOICE_DETAILS_TABLE_SUBSCRIPTION_TEST_ID)
    expect(subscriptionTable).toBeInTheDocument()
  })

  it('should render add fee button when conditions are met', () => {
    render(<InvoiceDetailsTable invoice={mockDraftInvoice} />)

    const addFeeButton = screen.getByTestId(INVOICE_DETAILS_TABLE_ADD_FEE_BUTTON_TEST_ID)
    expect(addFeeButton).toBeInTheDocument()
  })

  it('should not render add fee button when conditions are not met', () => {
    render(<InvoiceDetailsTable invoice={mockFinalizedInvoice} />)

    const addFeeButton = screen.queryByTestId(INVOICE_DETAILS_TABLE_ADD_FEE_BUTTON_TEST_ID)
    expect(addFeeButton).not.toBeInTheDocument()
  })
})
```

**Benefits demonstrated**:

- Constants are defined once in the component file
- Tests import and use the same constants
- Refactoring the test ID only requires changing it in one place
- TypeScript provides autocomplete and catches typos
- No coupling with translation keys or hardcoded strings

### Fixture Defaults Must Not Disable the Branch Under Test

A shared factory default that encodes the "off" state of the very branch a test covers makes
the test pass for the wrong reason. `buildRateCardForRateDrawer` defaulted `activeRate: null`,
so the "edit an active rate" test never reached the append boundary that made every save fail,
and it stayed green through two review cycles.

- A test that names a condition sets that condition explicitly. Never inherit it from a factory
  default: a null relation, a false flag, an empty collection.
- After writing a test for a conditional, reread it and ask: would this still pass if the
  condition were inverted in the source? If yes, the test does not cover the branch.

```typescript
// ❌ Bad - the fixture default is what makes the assertion pass
const rateCard = buildRateCardForRateDrawer() // activeRate: null
render(<RateDrawer rateCard={rateCard} />)

// ✅ Good - the branch under test is set explicitly
const rateCard = buildRateCardForRateDrawer({ activeRate: buildRate() })
render(<RateDrawer rateCard={rateCard} />)
```

### `toBeChecked()` Does Not Work on This Codebase's `Radio`

`src/components/form/Radio/Radio.tsx` spreads `isBoolean(value) ? { checked: value } : { value }`, so a
string-valued radio never sets the DOM `checked` attribute and `expect(input).toBeChecked()` silently
fails for it. The visual state lives in `<RadioIcon checked={checked} />`.

Assert the branch through what selecting it reveals — the slot, combobox or block it renders — not
through the input.

### A Regression Test Must Fail Without the Fix

Before handing off a regression test, revert the production change and rerun it: a test that still
passes does not guard the bug. Global state set by a mounted component (Luxon's `Settings.defaultZone`
under a `DatePicker`, a module-level cache) commonly masks the condition the test sets up.

Three shapes of assertion that pass whether or not the code works:

- **The expected value cannot tell the paths apart.** A mutation mock returning `'token-1'` when the
  fallback is also `'token-1'`, a query mock that accepts any variables, a
  `toBeGreaterThanOrEqual(4)` that holds without the element the test is named after. Make the
  expected value one that only the code under test can produce.
- **A guard makes it vacuous.** `if (buttons.length > 0) { expect(...) }` passes when nothing
  rendered. Drop the guard so an empty result fails.
- **The mock cannot reach the state under test.** A mocked `useNavigate` never unmounts, so a test
  for "redirects" and one for "renders the details" can both pass. A mutation mock that rejects with
  a GraphQL error cannot happen in production, where `errorPolicy: 'all'` resolves it
  (`.agents/skills/lago-frontend-patterns/references/graphql-errors.md`); rejecting only fits a
  network error. Mock at the level where the real behaviour still happens, or assert what the mock
  received.

### A Mocked Hook Returns the Same Instance Every Call

A mock returning an object (an Apollo client, a store, a router) must hoist it to a module-level
const. A fresh object per render changes every `useCallback`/`useEffect` keyed on it, and an effect
that resets state on that key re-runs forever: the suite hangs instead of failing.

```typescript
// ❌ Bad - new client every render
jest.mock('@apollo/client', () => ({ useApolloClient: () => ({ query: mockQuery }) }))

// ✅ Good - one stable instance
const mockClient = { query: jest.fn() }
jest.mock('@apollo/client', () => ({ useApolloClient: () => mockClient }))
```

### Use Component Props Types in Tests

**ALWAYS** import and use the component's exported props type when writing tests. Never create a separate type definition that duplicates the component's props structure.

**Why this matters**:

- Ensures tests stay in sync with component prop changes
- TypeScript will catch breaking changes immediately
- Reduces duplication and maintenance burden
- Provides better IDE support and autocomplete

### Timezone Handling in Tests

When testing components that display dates/times, **always enforce UTC timezone** to ensure consistent behavior across different environments (local development vs CI).

**Why this matters**:

- Local development machines may be in different timezones (e.g., UTC-3)
- CI servers typically run in UTC
- A date like `'2024-01-20T00:00:00Z'` (midnight UTC) will display as Jan 19 in timezones west of UTC

**Pattern to follow**:

```tsx
import { Settings } from 'luxon'

const originalDefaultZone = Settings.defaultZone

describe('MyComponent', () => {
  beforeAll(() => {
    Settings.defaultZone = 'UTC'
  })

  afterAll(() => {
    Settings.defaultZone = originalDefaultZone
  })

  // ... your tests
})
```

**Key points**:

- Store the original timezone before tests run
- Set `Settings.defaultZone = 'UTC'` in `beforeAll` or `beforeEach`
- Always restore the original timezone in `afterAll` or `afterEach` to avoid affecting other tests
- This applies to any test involving date formatting, especially snapshot tests
- For logic that converts between zones, add one case with `Settings.defaultZone = 'America/New_York'`
  set the same way. A negative offset is where an end-of-day or month-end date slips to the next
  day. Setting the `TZ` env var does nothing here: `Settings.defaultZone` overrides it

### Cypress specs own their data

Specs run in parallel shards, in any order. A spec that reads a customer, plan or coupon
another spec created, or logs in as a user another spec signed up, breaks the moment the two land
in different shards or run in a different order. So every spec seeds its own prerequisites
through the API, and uses the UI only for the flow it tests:

```ts
import { type E2eOrg, getSharedOrg, seedCustomer, seedPlan } from '../../support/seed'

const planName = `Coupon plan ${randomId}`

describe('Coupons', () => {
  let org: E2eOrg
  let customerId: string

  before(() => {
    getSharedOrg().then((sharedOrg) => {
      org = sharedOrg
      seedPlan(org, { name: planName })
      seedCustomer(org).then(({ id }) => {
        customerId = id
      })
    })
  })

  beforeEach(() => {
    cy.useOrg(org)
  })

  it('applies a coupon', () => {
    cy.visitApp(`/customer/${customerId}`)
    // ...
  })
})
```

- `getSharedOrg()` returns one org for every spec of a `cypress run` (cached by a task in the
  config process). `cy.useOrg(org)` sets the slug and premium flag, and `cy.visitApp()` then
  boots the app already logged in, without the login form.
- CI (`.github/workflows/cypress.yml`) splits every spec under `cypress/e2e` across matrix
  shards with `cypress-split`. Each shard is its own `cypress run` against its own Docker
  stack, so it signs up its own shared org, and a new spec runs without being listed anywhere.
- In the shared org, name every seeded record uniquely and reach it by name or id: pick
  options with `cy.contains('[data-option-index]', name)`, open a customer with
  `/customer/${id}`, never `[data-option-index="0"]` or a list row by position.
- `createOrg()` signs up a separate user and org through `registerUser`. Use it only when the
  spec changes org-wide settings (billing entity taxes or payment term), asserts an empty
  org, or needs users of its own (multi-org flows). The API throttles `registerUser` to 20
  per IP every 10 minutes, so keep these few.
- The `seed*` helpers send the app's own generated mutations (`CreatePlanDocument`, …) with
  their generated variable types, so a schema change fails the type check rather than the
  run. A spec that needs a resource with no helper yet adds one next to the others, the same
  way.
- Create through the UI only the resource the spec is about. The spec that tests creating
  that resource covers the form, and the e2e coverage gate (`scripts/e2e-coverage.js`)
  fails a PR whose specs stop covering a file the baseline covered.

### Premium vs non-premium in Cypress e2e

CI enables premium features by booting the API with the `LAGO_LICENSE` **secret**
(`.github/workflows/cypress.yml` → `ci/docker-compose.ci.yml`). GitHub does **not**
expose repo secrets to `pull_request` runs originating from **forks**, so
community/fork PRs run against a **non-premium** org (`currentUser.premium = false`).

A spec that unconditionally clicks a premium-gated control (graduated-percentage
charge model, percentage per-transaction min/max, spending minimum, minimum
commitment, progressive billing, subscription plan-override editing, …) gets the
`PremiumWarningDialog` instead of the expected input, so the assertion times out
on forks while passing internally — which is exactly what has blocked fork
contributions before.

**Rule: any step touching a premium-gated control must branch on premium.**
`cy.useOrg()`, `cy.login()` and `cy.signup()` capture the org's premium state from the
`getCurrentUserInfos` response; read it via the helpers in `cypress/support/e2e.ts`:

```ts
// Exercise the premium-only control only when licensed.
cy.whenPremium(() => {
  cy.get('[data-test="graduated_percentage"]').click({ force: true })
  // ... fill the tier table, save, assert ...
})

// Otherwise assert the gate so coverage is meaningful non-premium too.
cy.whenNotPremium(() => {
  cy.get(`[data-test="${DIALOG_TITLE_TEST_ID}"]`).should('exist') // PremiumWarningDialog
})

// Or read the boolean directly.
cy.getIsPremium().then((isPremium) => { /* ... */ })
```

Keep assertions that are true regardless of license (URL, plan name, submit)
**outside** the branches. See `t40-create-plan.cy.ts` for a worked example.
