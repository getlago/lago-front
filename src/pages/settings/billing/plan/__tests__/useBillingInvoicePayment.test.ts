import { act, renderHook } from '@testing-library/react'

import { SelfServeApiError, SelfServeTimeoutError } from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'

import { BillingInvoice } from '../../common/types'
import { isBillingInvoicePayable, useBillingInvoicePayment } from '../useBillingInvoicePayment'

const mockCreateBillingInvoicePaymentUrl = jest.fn()
const mockAddToast = jest.fn()
const mockOnNotPayable = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (toast: unknown) => mockAddToast(toast),
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  createBillingInvoicePaymentUrl: (...args: unknown[]) =>
    mockCreateBillingInvoicePaymentUrl(...args),
}))

const PAYMENT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123'

const INVOICE: BillingInvoice = {
  lagoId: 'invoice-id',
  number: 'LAG-005',
  issuingDate: '2026-10-11',
  totalAmountCents: 12635,
  currency: CurrencyEnum.Usd,
  paymentStatus: 'overdue',
}

const apiError = (status: number, code: string): SelfServeApiError =>
  new SelfServeApiError({ serviceName: 'billing-accounts', status, code, errorDetails: null })

// jsdom locks `window.location`; its methods can only be stubbed on the implementation object.
const getLocationImpl = (): Location => {
  const implSymbol = Object.getOwnPropertySymbols(window.location).find(
    (symbol) => symbol.description === 'impl',
  ) as symbol

  return (window.location as unknown as Record<symbol, Location>)[implSymbol]
}

const pay = async (): Promise<void> => {
  const { result } = renderHook(() => useBillingInvoicePayment({ onNotPayable: mockOnNotPayable }))

  await act(() => result.current.payInvoice(INVOICE))
}

describe('useBillingInvoicePayment', () => {
  let mockAssign: jest.SpyInstance

  beforeEach(() => {
    jest.clearAllMocks()
    mockAssign = jest.spyOn(getLocationImpl(), 'assign').mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GIVEN billing-accounts answers a payment link', () => {
    it('THEN should send the browser to Stripe Checkout in the same tab', async () => {
      mockCreateBillingInvoicePaymentUrl.mockResolvedValue(PAYMENT_URL)

      await pay()

      expect(mockCreateBillingInvoicePaymentUrl).toHaveBeenCalledWith('production-id', 'invoice-id')
      expect(mockAssign).toHaveBeenCalledWith(PAYMENT_URL)
      expect(mockAddToast).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN billing-accounts refuses the payment', () => {
    it('WHEN the invoice is no longer payable THEN should say so and reload the list', async () => {
      mockCreateBillingInvoicePaymentUrl.mockRejectedValue(apiError(422, 'invoice_not_payable'))

      await pay()

      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: 'text_17964039123882dyaof2svhl',
      })
      expect(mockOnNotPayable).toHaveBeenCalledTimes(1)
      expect(mockAssign).not.toHaveBeenCalled()
    })

    it.each([
      [429, 'too_many_provider_requests'],
      [409, 'concurrency_conflict'],
    ])('WHEN it answers %s %s THEN should ask to try again in a moment', async (status, code) => {
      mockCreateBillingInvoicePaymentUrl.mockRejectedValue(apiError(status, code))

      await pay()

      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: 'text_1796403912388e8cx47nxmw8',
      })
      expect(mockOnNotPayable).not.toHaveBeenCalled()
      expect(mockAssign).not.toHaveBeenCalled()
    })

    it.each([
      ['an unknown invoice', apiError(404, 'invoice_not_found')],
      ['a provider failure', apiError(422, 'third_party_error')],
      ['a timeout', new SelfServeTimeoutError('billing-accounts', null)],
    ])('WHEN it fails with %s THEN should show the generic error', async (_, error) => {
      mockCreateBillingInvoicePaymentUrl.mockRejectedValue(error)

      await pay()

      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: 'text_17964039123881fdbd3qfuiw',
      })
      expect(mockOnNotPayable).not.toHaveBeenCalled()
      expect(mockAssign).not.toHaveBeenCalled()
    })
  })
})

describe('isBillingInvoicePayable', () => {
  it.each([
    ['unpaid', true],
    ['overdue', true],
    ['paid', false],
  ] satisfies Array<[BillingInvoice['paymentStatus'], boolean]>)(
    'GIVEN a %s invoice THEN should answer %s',
    (paymentStatus, expected) => {
      expect(isBillingInvoicePayable({ ...INVOICE, paymentStatus })).toBe(expected)
    },
  )
})
