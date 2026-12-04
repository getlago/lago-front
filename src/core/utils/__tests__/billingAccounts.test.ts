import { SelfServeApiError } from '~/core/selfServe/client'

import {
  activateBillingAccount,
  checkBillingAccount,
  getFromBillingAccounts,
  isBillingAccountsFixturesModeOn,
  putToBillingAccounts,
  requestBillingAccounts,
  startBillingAccount,
} from '../billingAccounts'
import { BILLING_ACCOUNTS_FIXTURES_LS_KEY } from '../billingAccountsFixtures'

const mockEnvGlobalVar = jest.fn()
const mockGetItemFromLS = jest.fn()

jest.mock('~/core/apolloClient/reactiveVars', () => ({
  AUTH_TOKEN_LS_KEY: 'authToken',
  envGlobalVar: () => mockEnvGlobalVar(),
}))

jest.mock('~/core/utils/localStorage', () => ({
  getItemFromLS: (key: string) => mockGetItemFromLS(key),
}))

const BILLING_ACCOUNTS_URL = 'https://billing-accounts.example.com'
const TOKEN = 'session-token'
const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123'
const PAIR = { organizationId: 'production-id', sandboxOrganizationId: 'sandbox-id' }

const mockFetch = jest.fn()

const buildResponse = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(body),
})

const billingAccountBody = (state: string) => ({
  billing_account: {
    organization_id: 'production-id',
    sandbox_organization_id: 'sandbox-id',
    plan_code: 'self_serve',
    state,
    created_at: '2026-11-23T08:00:00Z',
    updated_at: '2026-11-23T08:00:00Z',
  },
})

describe('billingAccounts', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = mockFetch
    mockEnvGlobalVar.mockReturnValue({ billingAccountsUrl: BILLING_ACCOUNTS_URL })
    mockGetItemFromLS.mockReturnValue(TOKEN)
  })

  describe('startBillingAccount', () => {
    describe('GIVEN billing-accounts answers with a checkout URL', () => {
      it('THEN should post the pair with the session token and return the checkout URL', async () => {
        mockFetch.mockResolvedValue(
          buildResponse(200, {
            ...billingAccountBody('pending_payment_method'),
            checkout_url: CHECKOUT_URL,
          }),
        )

        const result = await startBillingAccount(PAIR)

        expect(mockGetItemFromLS).toHaveBeenCalledWith('authToken')
        expect(mockFetch).toHaveBeenCalledWith(`${BILLING_ACCOUNTS_URL}/api/v1/billing_accounts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
          body: JSON.stringify({
            billing_account: {
              organization_id: 'production-id',
              sandbox_organization_id: 'sandbox-id',
            },
          }),
          signal: expect.any(AbortSignal),
        })
        expect(result).toEqual({ checkoutUrl: CHECKOUT_URL })
      })
    })

    describe.each([
      ['the account is already active', { ...billingAccountBody('active'), checkout_url: null }],
      ['no checkout URL field', billingAccountBody('active')],
      ['a null body', null],
    ])('GIVEN billing-accounts answers %s', (_, body) => {
      it('THEN should return no checkout URL', async () => {
        mockFetch.mockResolvedValue(buildResponse(200, body))

        const result = await startBillingAccount(PAIR)

        expect(result).toEqual({ checkoutUrl: null })
      })
    })
  })

  describe('activateBillingAccount', () => {
    describe.each([
      ['active', true],
      ['pending_payment_method', false],
      ['suspended', false],
    ])('GIVEN billing-accounts answers %s', (state, isActive) => {
      it(`THEN should post without a body and answer isActive ${isActive}`, async () => {
        mockFetch.mockResolvedValue(buildResponse(200, billingAccountBody(state)))

        const result = await activateBillingAccount('production-id')

        expect(mockFetch).toHaveBeenCalledWith(
          `${BILLING_ACCOUNTS_URL}/api/v1/billing_accounts/production-id/activate`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
            body: undefined,
            signal: expect.any(AbortSignal),
          },
        )
        expect(result).toEqual({ isActive })
      })
    })

    describe.each([
      ['no billing account', {}],
      ['a null billing account', { billing_account: null }],
      ['a null body', null],
    ])('GIVEN billing-accounts answers %s', (_, body) => {
      it('THEN should answer not active', async () => {
        mockFetch.mockResolvedValue(buildResponse(200, body))

        const result = await activateBillingAccount('production-id')

        expect(result).toEqual({ isActive: false })
      })
    })

    describe('GIVEN billing-accounts answers an error', () => {
      it('THEN should reject with the self-serve API error', async () => {
        mockFetch.mockResolvedValue(
          buildResponse(404, {
            status: 404,
            error: 'Not Found',
            code: 'billing_account_not_found',
          }),
        )

        const error = await activateBillingAccount('production-id').catch((reason) => reason)

        expect(error).toBeInstanceOf(SelfServeApiError)
        expect(error).toMatchObject({
          message: 'billing-accounts answered 404',
          status: 404,
          code: 'billing_account_not_found',
        })
      })
    })
  })

  describe('getFromBillingAccounts', () => {
    describe('GIVEN a path and a query', () => {
      it('THEN should GET the path with the query and return the body', async () => {
        mockFetch.mockResolvedValue(buildResponse(200, { invoices: [] }))

        const result = await getFromBillingAccounts('/api/v1/billing_accounts/org/invoices', {
          search_term: undefined,
          cursor: 'next',
        })

        expect(mockFetch).toHaveBeenCalledWith(
          `${BILLING_ACCOUNTS_URL}/api/v1/billing_accounts/org/invoices?cursor=next`,
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${TOKEN}` },
            signal: expect.any(AbortSignal),
          },
        )
        expect(result).toEqual({ invoices: [] })
      })
    })
  })

  describe('putToBillingAccounts', () => {
    describe('GIVEN a path and a body', () => {
      it('THEN should PUT the JSON body and return the answer', async () => {
        mockFetch.mockResolvedValue(buildResponse(200, { billing_information: { name: 'Acme' } }))

        const result = await putToBillingAccounts(
          '/api/v1/billing_accounts/org/billing_information',
          {
            billing_information: { name: 'Acme' },
          },
        )

        expect(mockFetch).toHaveBeenCalledWith(
          `${BILLING_ACCOUNTS_URL}/api/v1/billing_accounts/org/billing_information`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
            body: JSON.stringify({ billing_information: { name: 'Acme' } }),
            signal: expect.any(AbortSignal),
          },
        )
        expect(result).toEqual({ billing_information: { name: 'Acme' } })
      })
    })
  })

  describe('checkBillingAccount', () => {
    describe('GIVEN billing-accounts answers 200', () => {
      it('THEN should GET the show route of the encoded organization and answer found', async () => {
        mockFetch.mockResolvedValue(buildResponse(200, billingAccountBody('suspended')))

        const result = await checkBillingAccount('org/1')

        expect(mockFetch).toHaveBeenCalledWith(
          `${BILLING_ACCOUNTS_URL}/api/v1/billing_accounts/org%2F1`,
          expect.objectContaining({ method: 'GET' }),
        )
        expect(result).toBe('found')
      })
    })

    describe.each([
      [404, 'billing_account_not_found', 'missing'],
      [403, 'not_organization_admin', 'not_admin'],
    ])('GIVEN billing-accounts answers %s %s', (status, code, expected) => {
      it(`THEN should answer ${expected}`, async () => {
        mockFetch.mockResolvedValue(buildResponse(status, { status, error: 'Refused', code }))

        expect(await checkBillingAccount('production-id')).toBe(expected)
      })
    })

    describe('GIVEN billing-accounts answers another error', () => {
      it('THEN should reject with it', async () => {
        mockFetch.mockResolvedValue(
          buildResponse(422, { status: 422, error: 'Unprocessable', code: 'third_party_error' }),
        )

        const error = await checkBillingAccount('production-id').catch((reason) => reason)

        expect(error).toBeInstanceOf(SelfServeApiError)
        expect(error).toMatchObject({ status: 422, code: 'third_party_error' })
      })
    })
  })

  describe('requestBillingAccounts', () => {
    const originalNodeEnv = process.env.NODE_ENV

    afterEach(() => {
      process.env.NODE_ENV = originalNodeEnv
      jest.useRealTimers()
    })

    describe('GIVEN the fixtures key is set outside the dev server', () => {
      it('THEN should call billing-accounts', async () => {
        process.env.NODE_ENV = 'production'
        mockFetch.mockResolvedValue(buildResponse(200, billingAccountBody('active')))
        mockGetItemFromLS.mockImplementation((key: string) =>
          key === BILLING_ACCOUNTS_FIXTURES_LS_KEY ? 'filled' : TOKEN,
        )

        await requestBillingAccounts({ method: 'GET', path: '/api/v1/billing_accounts/org' })

        expect(isBillingAccountsFixturesModeOn()).toBe(false)
        expect(mockFetch).toHaveBeenCalled()
      })
    })

    describe('GIVEN the fixtures key is set on the dev server', () => {
      it('THEN should answer from the fixtures without calling billing-accounts', async () => {
        process.env.NODE_ENV = 'development'
        jest.useFakeTimers()
        mockGetItemFromLS.mockImplementation((key: string) =>
          key === BILLING_ACCOUNTS_FIXTURES_LS_KEY ? 'filled' : TOKEN,
        )

        const result = requestBillingAccounts({
          method: 'GET',
          path: '/api/v1/billing_accounts/org/wallets',
        })

        await jest.runAllTimersAsync()

        expect(isBillingAccountsFixturesModeOn()).toBe(true)
        expect(await result).toMatchObject({ status: 200, body: { wallets: expect.any(Array) } })
        expect(mockFetch).not.toHaveBeenCalled()
      })
    })
  })
})
