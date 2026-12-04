import { SelfServeApiError } from '~/core/selfServe/client'

import {
  BillingAccountsResponseError,
  createBillingInvoicePaymentUrl,
  createBillingPaymentMethodCheckoutUrl,
  getBillingContract,
  getBillingCurrentUsage,
  getBillingInformationFieldErrors,
  getBillingInvoices,
  getBillingPaymentMethods,
  getBillingPlan,
  getBillingWallets,
  requestBillingInvoiceDownload,
  updateBillingInformation,
} from '../billingApi'
import { BillingInformation } from '../types'

const mockGetFromBillingAccounts = jest.fn()
const mockPutToBillingAccounts = jest.fn()
const mockRequestBillingAccounts = jest.fn()
const mockCaptureException = jest.fn()

jest.mock('~/core/utils/billingAccounts', () => ({
  ...jest.requireActual('~/core/utils/billingAccounts'),
  getFromBillingAccounts: (...args: unknown[]) => mockGetFromBillingAccounts(...args),
  putToBillingAccounts: (...args: unknown[]) => mockPutToBillingAccounts(...args),
  requestBillingAccounts: (...args: unknown[]) => mockRequestBillingAccounts(...args),
}))

jest.mock('@sentry/react', () => ({
  captureException: (...args: unknown[]) => mockCaptureException(...args),
}))

const ORGANIZATION_ID = 'production-id'
const ACCOUNT_PATH = `/api/v1/billing_accounts/${ORGANIZATION_ID}`
const INVOICE_ID = 'ae7f4ffc-ffc3-47ee-97a5-e8a420d24111'
const STRIPE_URL = 'https://checkout.stripe.com/c/pay/cs_test_123'

const apiError = (status: number, code: string, errorDetails: unknown = null): SelfServeApiError =>
  new SelfServeApiError({ serviceName: 'billing-accounts', status, code, errorDetails })

const BILLING_INFORMATION: BillingInformation = {
  name: 'Acme Analytics',
  legalName: '',
  taxIdentificationNumber: null,
  email: 'billing@acme.example',
  addressLine1: '500 Market Street',
  addressLine2: '',
  zipcode: '94105',
  city: 'San Francisco',
  state: 'CA',
  country: null,
}

const BILLING_INFORMATION_BODY = {
  billing_information: {
    name: 'Acme Analytics',
    legal_name: null,
    tax_identification_number: null,
    email: 'billing@acme.example',
    address_line1: '500 Market Street',
    address_line2: null,
    zipcode: '94105',
    city: 'San Francisco',
    state: 'CA',
    country: null,
  },
}

describe('billingApi', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getBillingContract', () => {
    describe('GIVEN the organization has a contract', () => {
      it('THEN should read it and answer the model', async () => {
        mockGetFromBillingAccounts.mockResolvedValue({
          contract: {
            status: 'active',
            plan_name: 'Pay as you go',
            started_at: '2026-05-11T14:05:02Z',
            ended_at: null,
          },
        })

        await expect(getBillingContract(ORGANIZATION_ID)).resolves.toEqual({
          status: 'active',
          planName: 'Pay as you go',
          startedAt: '2026-05-11T14:05:02Z',
          endedAt: null,
        })
        expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/contract`)
      })
    })

    describe('GIVEN the organization has no contract yet', () => {
      it('THEN should answer null', async () => {
        mockGetFromBillingAccounts.mockRejectedValue(apiError(404, 'contract_not_found'))

        await expect(getBillingContract(ORGANIZATION_ID)).resolves.toBeNull()
      })
    })

    describe('GIVEN billing-accounts fails', () => {
      it('THEN should pass the error on', async () => {
        const error = apiError(422, 'third_party_error')

        mockGetFromBillingAccounts.mockRejectedValue(error)

        await expect(getBillingContract(ORGANIZATION_ID)).rejects.toBe(error)
      })
    })

    describe('GIVEN billing-accounts answers an unexpected body', () => {
      it('THEN should fail and report it to Sentry once per endpoint', async () => {
        mockGetFromBillingAccounts.mockResolvedValue({ contract: { status: 'signed' } })

        await expect(getBillingContract(ORGANIZATION_ID)).rejects.toBeInstanceOf(
          BillingAccountsResponseError,
        )
        await expect(getBillingContract(ORGANIZATION_ID)).rejects.toBeInstanceOf(
          BillingAccountsResponseError,
        )

        expect(mockCaptureException).toHaveBeenCalledTimes(1)
        expect(mockCaptureException).toHaveBeenCalledWith(
          expect.any(BillingAccountsResponseError),
          {
            tags: { feature: 'billing_page', endpoint: 'contract' },
            extra: { zodIssues: expect.any(Array) },
          },
        )
      })
    })
  })

  describe('getBillingPlan', () => {
    describe('GIVEN the plan has a product of each rate model', () => {
      it('THEN should map each price and billing interval', async () => {
        mockGetFromBillingAccounts.mockResolvedValue({
          plan: {
            categories: [
              {
                name: 'Usage',
                products: [
                  {
                    name: 'Fixed Platform Fee',
                    unit: 'unit',
                    price: { rate_model: 'standard', currency: 'USD', amount: '0' },
                    billing_interval_unit: 'month',
                    billing_interval_count: 1,
                  },
                  {
                    name: 'Billing Volume',
                    unit: 'usd',
                    price: { rate_model: 'percentage', currency: 'USD', rate: '0.7' },
                    billing_interval_unit: null,
                    billing_interval_count: null,
                  },
                  {
                    name: 'Events',
                    unit: 'seat',
                    price: {
                      rate_model: 'graduated',
                      currency: 'USD',
                      graduated_ranges: [
                        { to_value: null, per_unit_amount: '0.005', flat_amount: '0' },
                      ],
                    },
                    billing_interval_unit: 'year',
                    billing_interval_count: 1,
                  },
                  {
                    name: 'Support',
                    unit: null,
                    price: null,
                    billing_interval_unit: null,
                    billing_interval_count: null,
                  },
                ],
              },
            ],
          },
        })

        await expect(getBillingPlan(ORGANIZATION_ID)).resolves.toEqual({
          categories: [
            {
              name: 'Usage',
              products: [
                {
                  name: 'Fixed Platform Fee',
                  unit: 'unit',
                  price: { rateModel: 'standard', currency: 'USD', amount: '0' },
                  billingInterval: { unit: 'month', count: 1 },
                },
                {
                  name: 'Billing Volume',
                  unit: 'usd',
                  price: { rateModel: 'percentage', currency: 'USD', rate: '0.7' },
                  billingInterval: null,
                },
                {
                  name: 'Events',
                  // An unknown unit falls back to the generic noun.
                  unit: null,
                  price: {
                    rateModel: 'graduated',
                    currency: 'USD',
                    graduatedRanges: [{ toValue: null, perUnitAmount: '0.005', flatAmount: '0' }],
                  },
                  billingInterval: { unit: 'year', count: 1 },
                },
                { name: 'Support', unit: null, price: null, billingInterval: null },
              ],
            },
          ],
        })
        expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/plan`)
      })
    })

    describe('GIVEN the organization has no contract yet', () => {
      it('THEN should answer null', async () => {
        mockGetFromBillingAccounts.mockRejectedValue(apiError(404, 'contract_not_found'))

        await expect(getBillingPlan(ORGANIZATION_ID)).resolves.toBeNull()
      })
    })
  })

  describe('getBillingInvoices', () => {
    beforeEach(() => {
      mockGetFromBillingAccounts.mockResolvedValue({
        invoices: [
          {
            lago_id: INVOICE_ID,
            number: 'LAG-7F3A-202611-006',
            issuing_date: '2026-11-11',
            total_amount_cents: 14392,
            currency: 'USD',
            payment_status: 'unpaid',
          },
        ],
        meta: { next_cursor: 'next-page' },
      })
    })

    describe('GIVEN a search term and a cursor', () => {
      it('THEN should send them and answer the page', async () => {
        await expect(
          getBillingInvoices(ORGANIZATION_ID, { searchTerm: '202611', cursor: 'page-2' }),
        ).resolves.toEqual({
          invoices: [
            {
              lagoId: INVOICE_ID,
              number: 'LAG-7F3A-202611-006',
              issuingDate: '2026-11-11',
              totalAmountCents: 14392,
              currency: 'USD',
              paymentStatus: 'unpaid',
            },
          ],
          nextCursor: 'next-page',
        })
        expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/invoices`, {
          search_term: '202611',
          cursor: 'page-2',
        })
      })
    })

    describe('GIVEN a blank search term', () => {
      it('THEN should send no search term', async () => {
        await getBillingInvoices(ORGANIZATION_ID, { searchTerm: '' })

        expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/invoices`, {
          search_term: undefined,
          cursor: undefined,
        })
      })
    })
  })

  describe('requestBillingInvoiceDownload', () => {
    describe('GIVEN the PDF is still generating', () => {
      it('THEN should answer generating', async () => {
        mockRequestBillingAccounts.mockResolvedValue({ status: 202, body: undefined })

        await expect(requestBillingInvoiceDownload(ORGANIZATION_ID, INVOICE_ID)).resolves.toEqual({
          status: 'generating',
        })
        expect(mockRequestBillingAccounts).toHaveBeenCalledWith({
          method: 'POST',
          path: `${ACCOUNT_PATH}/invoices/${INVOICE_ID}/download`,
        })
      })
    })

    describe('GIVEN the PDF is ready', () => {
      it('THEN should answer its URL', async () => {
        mockRequestBillingAccounts.mockResolvedValue({
          status: 200,
          body: { pdf_url: 'https://api.example.com/invoice.pdf' },
        })

        await expect(requestBillingInvoiceDownload(ORGANIZATION_ID, INVOICE_ID)).resolves.toEqual({
          status: 'ready',
          pdfUrl: 'https://api.example.com/invoice.pdf',
        })
      })
    })

    describe('GIVEN an invoice id with reserved characters', () => {
      it('THEN should encode it in the path', async () => {
        mockRequestBillingAccounts.mockResolvedValue({ status: 202, body: undefined })

        await requestBillingInvoiceDownload(ORGANIZATION_ID, 'a/b')

        expect(mockRequestBillingAccounts).toHaveBeenCalledWith({
          method: 'POST',
          path: `${ACCOUNT_PATH}/invoices/a%2Fb/download`,
        })
      })
    })
  })

  describe('createBillingInvoicePaymentUrl', () => {
    it('GIVEN billing-accounts answers a payment URL THEN should answer it', async () => {
      mockRequestBillingAccounts.mockResolvedValue({
        status: 200,
        body: { payment_url: STRIPE_URL },
      })

      await expect(createBillingInvoicePaymentUrl(ORGANIZATION_ID, INVOICE_ID)).resolves.toBe(
        STRIPE_URL,
      )
      expect(mockRequestBillingAccounts).toHaveBeenCalledWith({
        method: 'POST',
        path: `${ACCOUNT_PATH}/invoices/${INVOICE_ID}/payment_url`,
      })
    })
  })

  describe('getBillingWallets', () => {
    it('GIVEN wallets THEN should map them', async () => {
      mockGetFromBillingAccounts.mockResolvedValue({
        wallets: [
          { name: 'Usage credits', status: 'active', balance_cents: 70000, currency: 'USD' },
        ],
      })

      await expect(getBillingWallets(ORGANIZATION_ID)).resolves.toEqual([
        { name: 'Usage credits', status: 'active', balanceCents: 70000, currency: 'USD' },
      ])
      expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/wallets`)
    })
  })

  describe('getBillingCurrentUsage', () => {
    it('GIVEN usage lines THEN should map them', async () => {
      mockGetFromBillingAccounts.mockResolvedValue({
        current_usage: {
          plan_name: 'Pay as you go',
          currency: 'USD',
          amount_cents: 12903,
          from_datetime: '2026-11-11T00:00:00Z',
          to_datetime: '2026-12-10T23:59:59Z',
          lines: [
            {
              name: 'Billing Volume',
              unit: 'usd',
              units: '18432.55',
              amount_cents: 12903,
              from_datetime: '2026-11-11T00:00:00Z',
              to_datetime: '2026-12-10T23:59:59Z',
            },
          ],
        },
      })

      await expect(getBillingCurrentUsage(ORGANIZATION_ID)).resolves.toEqual({
        planName: 'Pay as you go',
        currency: 'USD',
        amountCents: 12903,
        fromDatetime: '2026-11-11T00:00:00Z',
        toDatetime: '2026-12-10T23:59:59Z',
        lines: [
          {
            name: 'Billing Volume',
            unit: 'usd',
            units: '18432.55',
            amountCents: 12903,
            fromDatetime: '2026-11-11T00:00:00Z',
            toDatetime: '2026-12-10T23:59:59Z',
          },
        ],
      })
      expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/current_usage`)
    })
  })

  describe('updateBillingInformation', () => {
    it('GIVEN blank fields THEN should send them as null and answer the saved information', async () => {
      mockPutToBillingAccounts.mockResolvedValue(BILLING_INFORMATION_BODY)

      await expect(updateBillingInformation(ORGANIZATION_ID, BILLING_INFORMATION)).resolves.toEqual(
        { ...BILLING_INFORMATION, legalName: null, addressLine2: null },
      )
      expect(mockPutToBillingAccounts).toHaveBeenCalledWith(
        `${ACCOUNT_PATH}/billing_information`,
        BILLING_INFORMATION_BODY,
      )
    })
  })

  describe('getBillingInformationFieldErrors', () => {
    describe('GIVEN a validation_errors failure', () => {
      it('THEN should answer the codes per field, leaving out unknown fields', () => {
        const error = apiError(422, 'validation_errors', {
          email: ['invalid_email_format'],
          address_line1: ['value_is_too_long'],
          plan_code: ['value_is_invalid'],
        })

        expect(getBillingInformationFieldErrors(error)).toEqual({
          email: ['invalid_email_format'],
          addressLine1: ['value_is_too_long'],
        })
      })
    })

    describe('GIVEN a validation_errors failure without field details', () => {
      it('THEN should answer null', () => {
        expect(getBillingInformationFieldErrors(apiError(422, 'validation_errors'))).toBeNull()
      })
    })

    describe('GIVEN another failure', () => {
      it.each([apiError(422, 'third_party_error'), new Error('network')])(
        'THEN should answer null',
        (error) => {
          expect(getBillingInformationFieldErrors(error)).toBeNull()
        },
      )
    })
  })

  describe('getBillingPaymentMethods', () => {
    it('GIVEN payment methods THEN should map them', async () => {
      mockGetFromBillingAccounts.mockResolvedValue({
        payment_methods: [{ lago_id: 'pm-1', is_default: true }],
      })

      await expect(getBillingPaymentMethods(ORGANIZATION_ID)).resolves.toEqual([
        { lagoId: 'pm-1', isDefault: true },
      ])
      expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/payment_methods`)
    })
  })

  describe('createBillingPaymentMethodCheckoutUrl', () => {
    it('GIVEN billing-accounts answers a checkout URL THEN should answer it', async () => {
      mockRequestBillingAccounts.mockResolvedValue({
        status: 200,
        body: { checkout_url: STRIPE_URL },
      })

      await expect(createBillingPaymentMethodCheckoutUrl(ORGANIZATION_ID)).resolves.toBe(STRIPE_URL)
      expect(mockRequestBillingAccounts).toHaveBeenCalledWith({
        method: 'POST',
        path: `${ACCOUNT_PATH}/payment_methods/checkout_url`,
      })
    })
  })
})
