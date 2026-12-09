import { CountryCode } from '~/generated/graphql'

import {
  createBillingInvoicePaymentUrl,
  createBillingPaymentMethodCheckoutUrl,
  getBillingContract,
  getBillingCurrentUsage,
  getBillingInformation,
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

jest.mock('~/core/utils/billingAccounts', () => ({
  ...jest.requireActual('~/core/utils/billingAccounts'),
  getFromBillingAccounts: (...args: unknown[]) => mockGetFromBillingAccounts(...args),
  putToBillingAccounts: (...args: unknown[]) => mockPutToBillingAccounts(...args),
  requestBillingAccounts: (...args: unknown[]) => mockRequestBillingAccounts(...args),
}))

const ORGANIZATION_ID = 'production-id'
const ACCOUNT_PATH = `/api/v1/billing_accounts/${ORGANIZATION_ID}`
const INVOICE_ID = 'ae7f4ffc-ffc3-47ee-97a5-e8a420d24111'
const STRIPE_URL = 'https://checkout.stripe.com/c/pay/cs_test_123'

const INFORMATION: BillingInformation = {
  name: 'Acme Analytics',
  legal_name: null,
  tax_identification_number: null,
  email: 'billing@acme.example',
  address_line1: '500 Market Street',
  address_line2: null,
  zipcode: '94105',
  city: 'San Francisco',
  state: 'CA',
  country: CountryCode.Us,
}

describe('billingApi', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe.each([
    ['getBillingContract', getBillingContract, '/contract', 'contract'],
    ['getBillingWallets', getBillingWallets, '/wallets', 'wallets'],
    ['getBillingCurrentUsage', getBillingCurrentUsage, '/current_usage', 'current_usage'],
    ['getBillingInformation', getBillingInformation, '/billing_information', 'billing_information'],
    ['getBillingPaymentMethods', getBillingPaymentMethods, '/payment_methods', 'payment_methods'],
  ])('%s', (_, read, path, root) => {
    it('THEN should read its endpoint and answer the body under its root', async () => {
      const data = { from: path }

      mockGetFromBillingAccounts.mockResolvedValue({ [root]: data })

      await expect(read(ORGANIZATION_ID)).resolves.toBe(data)
      expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}${path}`)
    })

    it.each([
      ['an empty body', undefined],
      ['a body without its root', {}],
    ])('GIVEN %s THEN should reject', async (__, body) => {
      mockGetFromBillingAccounts.mockResolvedValue(body)

      await expect(read(ORGANIZATION_ID)).rejects.toThrow(root)
    })
  })

  describe('getBillingContract', () => {
    it('GIVEN the account has no plan yet THEN should answer null', async () => {
      mockGetFromBillingAccounts.mockResolvedValue({ contract: null })

      await expect(getBillingContract(ORGANIZATION_ID)).resolves.toBeNull()
    })
  })

  describe('getBillingPlan', () => {
    it('THEN should read its endpoint and answer the body, which has no root', async () => {
      const plan = { categories: [] }

      mockGetFromBillingAccounts.mockResolvedValue(plan)

      await expect(getBillingPlan(ORGANIZATION_ID)).resolves.toEqual(plan)
      expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/plan`)
    })

    it('GIVEN an empty body THEN should reject', async () => {
      mockGetFromBillingAccounts.mockResolvedValue(undefined)

      await expect(getBillingPlan(ORGANIZATION_ID)).rejects.toThrow('categories')
    })
  })

  describe('getBillingInvoices', () => {
    it('GIVEN a search term and a cursor THEN should send them and answer the page', async () => {
      const page = { invoices: [], meta: { next_cursor: null } }

      mockGetFromBillingAccounts.mockResolvedValue(page)

      await expect(
        getBillingInvoices(ORGANIZATION_ID, { searchTerm: '202611', cursor: 'page-2' }),
      ).resolves.toEqual(page)
      expect(mockGetFromBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/invoices`, {
        search_term: '202611',
        cursor: 'page-2',
      })
    })

    it('GIVEN an empty body THEN should reject', async () => {
      mockGetFromBillingAccounts.mockResolvedValue(undefined)

      await expect(getBillingInvoices(ORGANIZATION_ID)).rejects.toThrow('invoices')
    })
  })

  describe('requestBillingInvoiceDownload', () => {
    it.each([
      [202, undefined, { status: 'generating' }],
      [
        200,
        { pdf_url: 'https://api.example.com/invoice.pdf' },
        { status: 'ready', pdfUrl: 'https://api.example.com/invoice.pdf' },
      ],
    ])(
      'GIVEN billing-accounts answers %s THEN should answer %j',
      async (status, body, expected) => {
        mockRequestBillingAccounts.mockResolvedValue({ status, body })

        await expect(requestBillingInvoiceDownload(ORGANIZATION_ID, INVOICE_ID)).resolves.toEqual(
          expected,
        )
        expect(mockRequestBillingAccounts).toHaveBeenCalledWith({
          method: 'POST',
          path: `${ACCOUNT_PATH}/invoices/${INVOICE_ID}/download`,
        })
      },
    )

    it('GIVEN a 200 without a PDF URL THEN should reject', async () => {
      mockRequestBillingAccounts.mockResolvedValue({ status: 200, body: undefined })

      await expect(requestBillingInvoiceDownload(ORGANIZATION_ID, INVOICE_ID)).rejects.toThrow(
        'pdf_url',
      )
    })
  })

  describe.each([
    [
      'createBillingInvoicePaymentUrl',
      () => createBillingInvoicePaymentUrl(ORGANIZATION_ID, INVOICE_ID),
      `/invoices/${INVOICE_ID}/payment_url`,
      { payment_url: STRIPE_URL },
    ],
    [
      'createBillingPaymentMethodCheckoutUrl',
      () => createBillingPaymentMethodCheckoutUrl(ORGANIZATION_ID),
      '/payment_methods/checkout_url',
      { checkout_url: STRIPE_URL },
    ],
  ])('%s', (_, create, path, body) => {
    it('THEN should answer the Stripe Checkout URL', async () => {
      mockRequestBillingAccounts.mockResolvedValue({ status: 200, body })

      await expect(create()).resolves.toBe(STRIPE_URL)
      expect(mockRequestBillingAccounts).toHaveBeenCalledWith({
        method: 'POST',
        path: `${ACCOUNT_PATH}${path}`,
      })
    })

    it('GIVEN an empty body THEN should reject', async () => {
      mockRequestBillingAccounts.mockResolvedValue({ status: 200, body: undefined })

      await expect(create()).rejects.toThrow(Object.keys(body)[0])
    })
  })

  describe('updateBillingInformation', () => {
    it('THEN should send the information under its root and answer the saved one', async () => {
      mockPutToBillingAccounts.mockResolvedValue({ billing_information: INFORMATION })

      await expect(updateBillingInformation(ORGANIZATION_ID, INFORMATION)).resolves.toBe(
        INFORMATION,
      )
      expect(mockPutToBillingAccounts).toHaveBeenCalledWith(`${ACCOUNT_PATH}/billing_information`, {
        billing_information: INFORMATION,
      })
    })
  })
})
