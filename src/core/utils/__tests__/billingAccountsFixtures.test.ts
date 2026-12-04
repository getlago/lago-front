import { ZodType } from 'zod'

import { SelfServeRequest, SelfServeResponse } from '~/core/selfServe/client'
import {
  billingInformationResponseSchema,
  contractResponseSchema,
  currentUsageResponseSchema,
  invoicesResponseSchema,
  paymentMethodsResponseSchema,
  planResponseSchema,
  walletsResponseSchema,
} from '~/pages/settings/billing/common/billingApiSchemas'

import {
  BILLING_ACCOUNTS_FIXTURES_LS_KEY,
  BillingAccountsFixturesMode,
} from '../billingAccountsFixtures'

type FixturesModule = typeof import('../billingAccountsFixtures')

const FIXTURES_DELAY_MS = 400
const ORGANIZATION_ID = 'production-id'
const GENERATING_INVOICE_ID = 'ae7f4ffc-ffc3-47ee-97a5-e8a420d24111'
const OVERDUE_INVOICE_ID = 'e310ee08-061c-4635-ab23-c698018cc6a5'
const PAID_INVOICE_ID = 'f86d41cc-2544-4a4a-84ae-23710f5f4170'
const SECOND_PAGE_CURSOR = 'eyJhZnRlciI6ImQ3NmM4NmMzIn0'

const READS: Array<[string, ZodType]> = [
  ['/contract', contractResponseSchema],
  ['/plan', planResponseSchema],
  ['/invoices', invoicesResponseSchema],
  ['/wallets', walletsResponseSchema],
  ['/current_usage', currentUsageResponseSchema],
  ['/billing_information', billingInformationResponseSchema],
  ['/payment_methods', paymentMethodsResponseSchema],
]

const accountPath = (subPath = ''): string =>
  `/api/v1/billing_accounts/${ORGANIZATION_ID}${subPath}`

const get = (subPath: string, query?: SelfServeRequest['query']): SelfServeRequest => ({
  method: 'GET',
  path: accountPath(subPath),
  query,
})

const post = (subPath: string): SelfServeRequest => ({ method: 'POST', path: accountPath(subPath) })

const putBillingInformation = (billingInformation: Record<string, string | null>) =>
  ({
    method: 'PUT',
    path: accountPath('/billing_information'),
    body: { billing_information: billingInformation },
  }) satisfies SelfServeRequest

describe('billingAccountsFixtures', () => {
  const originalNodeEnv = process.env.NODE_ENV
  let fixtures: FixturesModule

  // Settles the answer before the delay runs out so a refusal is never left unhandled.
  const answer = async (
    mode: BillingAccountsFixturesMode,
    request: SelfServeRequest,
  ): Promise<SelfServeResponse> => {
    const settled = fixtures.answerFromBillingAccountsFixtures(mode, request).then(
      (response) => ({ response }),
      (error: unknown) => ({ error }),
    )

    await jest.advanceTimersByTimeAsync(FIXTURES_DELAY_MS)

    const result = await settled

    if ('error' in result) throw result.error

    return result.response
  }

  beforeEach(async () => {
    jest.resetModules()
    jest.useFakeTimers()
    fixtures = await import('../billingAccountsFixtures')
  })

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv
    localStorage.clear()
    jest.useRealTimers()
  })

  describe('getBillingAccountsFixturesMode', () => {
    describe('GIVEN the dev server', () => {
      beforeEach(() => {
        process.env.NODE_ENV = 'development'
      })

      it.each(['filled', 'empty', 'error'])(
        'WHEN the key holds %s THEN should return that mode',
        (mode) => {
          localStorage.setItem(BILLING_ACCOUNTS_FIXTURES_LS_KEY, mode)

          expect(fixtures.getBillingAccountsFixturesMode()).toBe(mode)
        },
      )

      it('WHEN the key is missing THEN should return null', () => {
        expect(fixtures.getBillingAccountsFixturesMode()).toBeNull()
      })

      it('WHEN the key holds an unknown mode THEN should return null', () => {
        localStorage.setItem(BILLING_ACCOUNTS_FIXTURES_LS_KEY, 'full')

        expect(fixtures.getBillingAccountsFixturesMode()).toBeNull()
      })
    })

    it.each(['production', 'test'])('GIVEN NODE_ENV %s THEN should return null', (nodeEnv) => {
      process.env.NODE_ENV = nodeEnv
      localStorage.setItem(BILLING_ACCOUNTS_FIXTURES_LS_KEY, 'filled')

      expect(fixtures.getBillingAccountsFixturesMode()).toBeNull()
    })
  })

  describe('answerFromBillingAccountsFixtures', () => {
    describe('GIVEN any mode', () => {
      it('THEN should answer after a short delay', async () => {
        const onAnswer = jest.fn()

        fixtures.answerFromBillingAccountsFixtures('filled', get('')).then(onAnswer)

        await jest.advanceTimersByTimeAsync(FIXTURES_DELAY_MS - 1)
        expect(onAnswer).not.toHaveBeenCalled()

        await jest.advanceTimersByTimeAsync(1)
        expect(onAnswer).toHaveBeenCalledTimes(1)
      })

      it.each<BillingAccountsFixturesMode>(['filled', 'empty', 'error'])(
        'WHEN the %s mode shows the billing account THEN should answer it for the organization',
        async (mode) => {
          const response = await answer(mode, get(''))

          expect(response).toEqual({
            status: 200,
            body: {
              billing_account: expect.objectContaining({
                organization_id: ORGANIZATION_ID,
                state: 'active',
              }),
            },
          })
        },
      )

      it('WHEN the path is not a billing account route THEN should answer 404', async () => {
        await expect(
          answer('filled', { method: 'GET', path: '/api/v1/organizations' }),
        ).rejects.toMatchObject({ name: 'SelfServeApiError', status: 404, code: 'not_found' })
      })

      it('WHEN the billing account route is unknown THEN should answer 404', async () => {
        await expect(answer('filled', get('/subscriptions'))).rejects.toMatchObject({
          status: 404,
          code: 'not_found',
        })
      })
    })

    describe('GIVEN the filled mode', () => {
      it.each(READS)(
        'WHEN reading %s THEN should answer a body the page accepts',
        async (route, schema) => {
          const response = await answer('filled', get(route))

          expect(response.status).toBe(200)
          expect(schema.safeParse(response.body).success).toBe(true)
        },
      )

      it('WHEN listing invoices THEN should page them four at a time', async () => {
        const firstPage = invoicesResponseSchema.parse(
          (await answer('filled', get('/invoices'))).body,
        )
        const secondPage = invoicesResponseSchema.parse(
          (await answer('filled', get('/invoices', { cursor: firstPage.nextCursor ?? undefined })))
            .body,
        )

        expect(firstPage.invoices).toHaveLength(4)
        expect(firstPage.nextCursor).toBe(SECOND_PAGE_CURSOR)
        expect(secondPage.invoices.map(({ number }) => number)).toEqual([
          'LAG-7F3A-202607-002',
          'LAG-7F3A-202606-001',
        ])
        expect(secondPage.nextCursor).toBeNull()
      })

      it('WHEN searching invoices THEN should answer the matching numbers on one page', async () => {
        const page = invoicesResponseSchema.parse(
          (await answer('filled', get('/invoices', { search_term: ' lag-7f3a-202609 ' }))).body,
        )

        expect(page.invoices.map(({ number }) => number)).toEqual(['LAG-7F3A-202609-004'])
        expect(page.nextCursor).toBeNull()
      })

      it('WHEN the cursor is unknown THEN should answer 422 invalid_pagination_cursor', async () => {
        await expect(answer('filled', get('/invoices', { cursor: 'stale' }))).rejects.toMatchObject(
          {
            status: 422,
            code: 'invalid_pagination_cursor',
          },
        )
      })

      it('WHEN downloading the latest invoice THEN should answer 202 twice, then the PDF', async () => {
        const download = post(`/invoices/${GENERATING_INVOICE_ID}/download`)

        expect(await answer('filled', download)).toEqual({ status: 202, body: undefined })
        expect(await answer('filled', download)).toEqual({ status: 202, body: undefined })
        expect(await answer('filled', download)).toEqual({
          status: 200,
          body: {
            pdf_url:
              'https://api.example.com/rails/active_storage/blobs/redirect/fixture/LAG-7F3A-202611-006.pdf',
          },
        })
      })

      it('WHEN downloading an older invoice THEN should answer the PDF at once', async () => {
        const response = await answer('filled', post(`/invoices/${PAID_INVOICE_ID}/download`))

        expect(response.status).toBe(200)
      })

      it('WHEN downloading an unknown invoice THEN should answer 404 invoice_not_found', async () => {
        await expect(answer('filled', post('/invoices/unknown/download'))).rejects.toMatchObject({
          status: 404,
          code: 'invoice_not_found',
        })
      })

      it('WHEN paying an overdue invoice THEN should answer a payment URL', async () => {
        const response = await answer('filled', post(`/invoices/${OVERDUE_INVOICE_ID}/payment_url`))

        expect(response).toEqual({ status: 200, body: { payment_url: window.location.href } })
      })

      it('WHEN paying a paid invoice THEN should answer 422 invoice_not_payable', async () => {
        await expect(
          answer('filled', post(`/invoices/${PAID_INVOICE_ID}/payment_url`)),
        ).rejects.toMatchObject({ status: 422, code: 'invoice_not_payable' })
      })

      it('WHEN asking for a checkout URL THEN should answer one', async () => {
        const response = await answer('filled', post('/payment_methods/checkout_url'))

        expect(response).toEqual({ status: 200, body: { checkout_url: window.location.href } })
      })

      it('WHEN saving billing information THEN should answer it and keep it for the next read', async () => {
        const saved = await answer('filled', putBillingInformation({ city: 'Oakland', state: '' }))
        const read = await answer('filled', get('/billing_information'))

        expect(saved).toEqual(read)
        expect(read.body).toEqual({
          billing_information: expect.objectContaining({
            name: 'Acme Analytics',
            city: 'Oakland',
            state: null,
          }),
        })
      })

      it('WHEN saving an invalid email and country THEN should answer 422 with field errors', async () => {
        await expect(
          answer('filled', putBillingInformation({ email: 'billing', country: 'usa' })),
        ).rejects.toMatchObject({
          status: 422,
          code: 'validation_errors',
          errorDetails: { email: ['invalid_email_format'], country: ['not_a_valid_country_code'] },
        })

        const read = await answer('filled', get('/billing_information'))

        expect(read.body).toEqual({
          billing_information: expect.objectContaining({
            email: 'billing@acme.example',
            country: 'US',
          }),
        })
      })
    })

    describe('GIVEN the empty mode', () => {
      it.each(['/contract', '/plan'])(
        'WHEN reading %s THEN should answer 404 contract_not_found',
        async (route) => {
          await expect(answer('empty', get(route))).rejects.toMatchObject({
            status: 404,
            code: 'contract_not_found',
          })
        },
      )

      it.each(READS.slice(2))(
        'WHEN reading %s THEN should answer an empty body the page accepts',
        async (route, schema) => {
          const response = await answer('empty', get(route))

          expect(schema.safeParse(response.body).success).toBe(true)
        },
      )

      it('WHEN listing THEN should answer no invoices, wallets, usage lines or payment methods', async () => {
        expect((await answer('empty', get('/invoices'))).body).toEqual({
          invoices: [],
          meta: { next_cursor: null },
        })
        expect((await answer('empty', get('/wallets'))).body).toEqual({ wallets: [] })
        expect((await answer('empty', get('/payment_methods'))).body).toEqual({
          payment_methods: [],
        })
        expect(
          currentUsageResponseSchema.parse((await answer('empty', get('/current_usage'))).body),
        ).toEqual({
          planName: null,
          currency: null,
          amountCents: 0,
          fromDatetime: null,
          toDatetime: null,
          lines: [],
        })
      })

      it('WHEN reading billing information THEN should answer the signup email only', async () => {
        const information = billingInformationResponseSchema.parse(
          (await answer('empty', get('/billing_information'))).body,
        )

        expect(information).toEqual({
          name: null,
          legalName: null,
          taxIdentificationNumber: null,
          email: 'billing@acme.example',
          addressLine1: null,
          addressLine2: null,
          zipcode: null,
          city: null,
          state: null,
          country: null,
        })
      })

      it('WHEN downloading an invoice THEN should answer 404 invoice_not_found', async () => {
        await expect(
          answer('empty', post(`/invoices/${GENERATING_INVOICE_ID}/download`)),
        ).rejects.toMatchObject({ status: 404, code: 'invoice_not_found' })
      })
    })

    describe('GIVEN the error mode', () => {
      it.each([
        get('/contract'),
        get('/invoices'),
        post(`/invoices/${GENERATING_INVOICE_ID}/download`),
        putBillingInformation({ city: 'Oakland' }),
      ])('WHEN calling $method $path THEN should answer 422 third_party_error', async (request) => {
        await expect(answer('error', request)).rejects.toMatchObject({
          status: 422,
          code: 'third_party_error',
          errorDetails: expect.objectContaining({ third_party: 'lago_billing' }),
        })
      })
    })
  })
})
