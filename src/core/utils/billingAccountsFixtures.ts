// Stands in for billing-accounts until it serves the Billing page endpoints. Dev server only:
// `localStorage.setItem('billingAccountsFixtures', 'filled' | 'empty' | 'error')`, then reload.
import { SelfServeApiError, SelfServeRequest, SelfServeResponse } from '~/core/selfServe/client'
import { getItemFromLS } from '~/core/utils/localStorage'

export const BILLING_ACCOUNTS_FIXTURES_LS_KEY = 'billingAccountsFixtures'

const FIXTURES_MODES = ['filled', 'empty', 'error'] as const

export type BillingAccountsFixturesMode = (typeof FIXTURES_MODES)[number]

const FIXTURES_DELAY_MS = 400
const BILLING_ACCOUNT_ROUTE = /^\/api\/v1\/billing_accounts\/([^/]+)(\/.*)?$/
const INVOICE_ACTION_ROUTE = /^\/invoices\/([^/]+)\/(download|payment_url)$/
const SECOND_INVOICES_PAGE_CURSOR = 'eyJhZnRlciI6ImQ3NmM4NmMzIn0'
const INVOICES_PAGE_SIZE = 4
const GENERATING_INVOICE_ID = 'ae7f4ffc-ffc3-47ee-97a5-e8a420d24111'
const GENERATING_DOWNLOAD_ATTEMPTS = 2

type FixtureAnswer = { status: number; body?: unknown }

const notFound = (code: string): FixtureAnswer => ({
  status: 404,
  body: { status: 404, error: 'Not Found', code },
})

const unprocessable = (code: string, errorDetails?: unknown): FixtureAnswer => ({
  status: 422,
  body: { status: 422, error: 'Unprocessable Entity', code, error_details: errorDetails },
})

const THIRD_PARTY_ERROR = unprocessable('third_party_error', {
  third_party: 'lago_billing',
  thirdparty_error: 'The billing service could not answer.',
})

const CONTRACT = {
  contract: {
    status: 'active',
    plan_name: 'Pay as you go',
    started_at: '2026-05-11T14:05:02Z',
    ended_at: null,
  },
}

const PLAN = {
  plan: {
    categories: [
      {
        name: 'Subscription',
        products: [
          {
            name: 'Fixed Platform Fee',
            unit: 'unit',
            price: { rate_model: 'standard', currency: 'USD', amount: '0' },
            billing_interval_unit: 'month',
            billing_interval_count: 1,
          },
        ],
      },
      {
        name: 'Usage',
        products: [
          {
            name: 'Billing Volume',
            unit: 'usd',
            price: { rate_model: 'percentage', currency: 'USD', rate: '0.7' },
            billing_interval_unit: 'month',
            billing_interval_count: 1,
          },
          {
            name: 'Events',
            unit: 'event',
            price: {
              rate_model: 'graduated',
              currency: 'USD',
              graduated_ranges: [
                { to_value: '5000000', per_unit_amount: '0', flat_amount: '0' },
                { to_value: null, per_unit_amount: '0.005', flat_amount: '0' },
              ],
            },
            billing_interval_unit: 'month',
            billing_interval_count: 1,
          },
        ],
      },
    ],
  },
}

const INVOICES = [
  {
    lago_id: GENERATING_INVOICE_ID,
    number: 'LAG-7F3A-202611-006',
    issuing_date: '2026-11-11',
    total_amount_cents: 14392,
    currency: 'USD',
    payment_status: 'unpaid',
  },
  {
    lago_id: 'e310ee08-061c-4635-ab23-c698018cc6a5',
    number: 'LAG-7F3A-202610-005',
    issuing_date: '2026-10-11',
    total_amount_cents: 12635,
    currency: 'USD',
    payment_status: 'overdue',
  },
  {
    lago_id: 'f86d41cc-2544-4a4a-84ae-23710f5f4170',
    number: 'LAG-7F3A-202609-004',
    issuing_date: '2026-09-11',
    total_amount_cents: 9870,
    currency: 'USD',
    payment_status: 'paid',
  },
  {
    lago_id: 'd76c86c3-5e0c-414e-a711-9f471ebf9eba',
    number: 'LAG-7F3A-202608-003',
    issuing_date: '2026-08-11',
    total_amount_cents: 8421,
    currency: 'USD',
    payment_status: 'paid',
  },
  {
    lago_id: '730a9f4c-6f0c-4d12-a75a-558444aee7b3',
    number: 'LAG-7F3A-202607-002',
    issuing_date: '2026-07-11',
    total_amount_cents: 6160,
    currency: 'USD',
    payment_status: 'paid',
  },
  {
    lago_id: '7805b318-2a9e-4c0c-8763-e82c5214fae0',
    number: 'LAG-7F3A-202606-001',
    issuing_date: '2026-06-11',
    total_amount_cents: 0,
    currency: 'USD',
    payment_status: 'paid',
  },
]

const WALLETS = {
  wallets: [
    { name: 'Billing Volume Credits', status: 'active', balance_cents: 70000, currency: 'USD' },
    { name: 'Usage Events Credits', status: 'active', balance_cents: 10000, currency: 'USD' },
  ],
}

const USAGE_PERIOD = { from_datetime: '2026-11-11T00:00:00Z', to_datetime: '2026-12-10T23:59:59Z' }

const CURRENT_USAGE = {
  current_usage: {
    plan_name: 'Pay as you go',
    currency: 'USD',
    amount_cents: 12903,
    ...USAGE_PERIOD,
    lines: [
      { name: 'Fixed Platform Fee', unit: 'unit', units: '1.0', amount_cents: 0, ...USAGE_PERIOD },
      {
        name: 'Billing Volume',
        unit: 'usd',
        units: '18432.55',
        amount_cents: 12903,
        ...USAGE_PERIOD,
      },
      { name: 'Events', unit: 'event', units: '1284311.0', amount_cents: 0, ...USAGE_PERIOD },
    ],
  },
}

const EMPTY_CURRENT_USAGE = {
  current_usage: {
    plan_name: null,
    currency: null,
    amount_cents: 0,
    from_datetime: null,
    to_datetime: null,
    lines: [],
  },
}

const EMPTY_BILLING_INFORMATION: Record<string, string | null> = {
  name: null,
  legal_name: null,
  tax_identification_number: null,
  email: 'billing@acme.example',
  address_line1: null,
  address_line2: null,
  zipcode: null,
  city: null,
  state: null,
  country: null,
}

const BILLING_INFORMATION: Record<string, string | null> = {
  name: 'Acme Analytics',
  legal_name: 'Acme Analytics, Inc.',
  tax_identification_number: '12-3456789',
  email: 'billing@acme.example',
  address_line1: '500 Market Street',
  address_line2: 'Suite 400',
  zipcode: '94105',
  city: 'San Francisco',
  state: 'CA',
  country: 'US',
}

const PAYMENT_METHODS = {
  payment_methods: [
    { lago_id: 'c2c881de-c9cb-48de-bddf-bc703d24f57e', is_default: true },
    { lago_id: '3a990f3d-8fa0-4af0-988d-916c2ed19573', is_default: false },
  ],
}

const downloadAttempts = new Map<string, number>()
const savedBillingInformation = new Map<
  BillingAccountsFixturesMode,
  Record<string, string | null>
>()

const pdfUrlOf = (invoiceNumber: string): string =>
  `https://api.example.com/rails/active_storage/blobs/redirect/fixture/${invoiceNumber}.pdf`

// Stripe would send the user back to the app: reloading the current page stands in for it.
const stripeReturnUrl = (): string => window.location.href

const listInvoices = (
  mode: BillingAccountsFixturesMode,
  query: Record<string, string | undefined> = {},
): FixtureAnswer => {
  if (mode === 'empty') return { status: 200, body: { invoices: [], meta: { next_cursor: null } } }

  const searchTerm = query.search_term?.trim().toLowerCase()

  if (searchTerm) {
    const invoices = INVOICES.filter((invoice) => invoice.number.toLowerCase().includes(searchTerm))

    return { status: 200, body: { invoices, meta: { next_cursor: null } } }
  }

  if (!query.cursor) {
    return {
      status: 200,
      body: {
        invoices: INVOICES.slice(0, INVOICES_PAGE_SIZE),
        meta: { next_cursor: SECOND_INVOICES_PAGE_CURSOR },
      },
    }
  }

  if (query.cursor !== SECOND_INVOICES_PAGE_CURSOR) {
    return unprocessable('invalid_pagination_cursor')
  }

  return {
    status: 200,
    body: { invoices: INVOICES.slice(INVOICES_PAGE_SIZE), meta: { next_cursor: null } },
  }
}

const answerInvoiceAction = (
  mode: BillingAccountsFixturesMode,
  invoiceId: string,
  action: string,
): FixtureAnswer => {
  const invoice = mode === 'filled' ? INVOICES.find(({ lago_id }) => lago_id === invoiceId) : null

  if (!invoice) return notFound('invoice_not_found')

  if (action === 'payment_url') {
    if (invoice.payment_status === 'paid') return unprocessable('invoice_not_payable')

    return { status: 200, body: { payment_url: stripeReturnUrl() } }
  }

  const attempts = (downloadAttempts.get(invoiceId) ?? 0) + 1

  downloadAttempts.set(invoiceId, attempts)

  if (invoiceId === GENERATING_INVOICE_ID && attempts <= GENERATING_DOWNLOAD_ATTEMPTS) {
    return { status: 202 }
  }

  return { status: 200, body: { pdf_url: pdfUrlOf(invoice.number) } }
}

const updateBillingInformation = (
  mode: BillingAccountsFixturesMode,
  body: unknown,
): FixtureAnswer => {
  const current = savedBillingInformation.get(mode) ?? {}
  const edits =
    typeof body === 'object' && body !== null && 'billing_information' in body
      ? body.billing_information
      : null
  const next = { ...current }

  if (typeof edits === 'object' && edits !== null) {
    Object.entries(edits).forEach(([key, value]: [string, unknown]) => {
      if (key in current && (typeof value === 'string' || value === null)) {
        next[key] = value || null
      }
    })
  }

  const errorDetails: Record<string, string[]> = {}

  if (next.email && !next.email.includes('@')) errorDetails.email = ['invalid_email_format']
  if (next.country && !/^[A-Z]{2}$/.test(next.country)) {
    errorDetails.country = ['not_a_valid_country_code']
  }

  if (Object.keys(errorDetails).length) return unprocessable('validation_errors', errorDetails)

  savedBillingInformation.set(mode, next)

  return { status: 200, body: { billing_information: next } }
}

const answerAccountRoute = (
  mode: BillingAccountsFixturesMode,
  organizationId: string,
  route: string,
  request: SelfServeRequest,
): FixtureAnswer => {
  const isEmpty = mode === 'empty'
  const routeKey = `${request.method} ${route}`

  if (routeKey === 'GET ') {
    return {
      status: 200,
      body: {
        billing_account: {
          organization_id: organizationId,
          sandbox_organization_id: null,
          plan_code: 'lago_launch',
          state: 'active',
          created_at: '2026-05-11T14:03:27Z',
          updated_at: '2026-05-11T14:05:02Z',
        },
      },
    }
  }

  if (mode === 'error') return THIRD_PARTY_ERROR

  const invoiceAction = request.method === 'POST' ? INVOICE_ACTION_ROUTE.exec(route) : null

  if (invoiceAction) return answerInvoiceAction(mode, invoiceAction[1], invoiceAction[2])

  if (!savedBillingInformation.has(mode)) {
    savedBillingInformation.set(mode, isEmpty ? EMPTY_BILLING_INFORMATION : BILLING_INFORMATION)
  }

  switch (routeKey) {
    case 'GET /contract':
      return isEmpty ? notFound('contract_not_found') : { status: 200, body: CONTRACT }
    case 'GET /plan':
      return isEmpty ? notFound('contract_not_found') : { status: 200, body: PLAN }
    case 'GET /invoices':
      return listInvoices(mode, request.query)
    case 'GET /wallets':
      return { status: 200, body: isEmpty ? { wallets: [] } : WALLETS }
    case 'GET /current_usage':
      return { status: 200, body: isEmpty ? EMPTY_CURRENT_USAGE : CURRENT_USAGE }
    case 'GET /billing_information':
      return { status: 200, body: { billing_information: savedBillingInformation.get(mode) } }
    case 'PUT /billing_information':
      return updateBillingInformation(mode, request.method === 'PUT' ? request.body : null)
    case 'GET /payment_methods':
      return { status: 200, body: isEmpty ? { payment_methods: [] } : PAYMENT_METHODS }
    case 'POST /payment_methods/checkout_url':
      return { status: 200, body: { checkout_url: stripeReturnUrl() } }
    default:
      return notFound('not_found')
  }
}

const isFixturesMode = (value: unknown): value is BillingAccountsFixturesMode =>
  FIXTURES_MODES.some((mode) => mode === value)

export const getBillingAccountsFixturesMode = (): BillingAccountsFixturesMode | null => {
  if (process.env.NODE_ENV !== 'development') return null

  const value: unknown = getItemFromLS(BILLING_ACCOUNTS_FIXTURES_LS_KEY)

  return isFixturesMode(value) ? value : null
}

export const answerFromBillingAccountsFixtures = async (
  mode: BillingAccountsFixturesMode,
  request: SelfServeRequest,
): Promise<SelfServeResponse> => {
  await new Promise((resolve) => setTimeout(resolve, FIXTURES_DELAY_MS))

  const match = BILLING_ACCOUNT_ROUTE.exec(request.path)
  const answer = match
    ? answerAccountRoute(mode, decodeURIComponent(match[1]), match[2] ?? '', request)
    : notFound('not_found')

  if (answer.status >= 400) {
    const body = typeof answer.body === 'object' && answer.body !== null ? answer.body : {}

    throw new SelfServeApiError({
      serviceName: 'billing-accounts',
      status: answer.status,
      code: 'code' in body && typeof body.code === 'string' ? body.code : null,
      errorDetails: ('error_details' in body && body.error_details) || null,
    })
  }

  return { status: answer.status, body: answer.body }
}
