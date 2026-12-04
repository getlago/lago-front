import { act, renderHook, RenderHookResult } from '@testing-library/react'

import { SelfServeApiError, SelfServeTimeoutError } from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'

import { BillingInvoice } from '../../common/types'
import { isBillingInvoicePayable, useBillingInvoicePayment } from '../useBillingInvoicePayment'

const mockCreateBillingInvoicePaymentUrl = jest.fn()
const mockOpenStripeCheckout = jest.fn()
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

jest.mock('../../common/openStripeCheckout', () => ({
  openStripeCheckout: (url: string) => mockOpenStripeCheckout(url),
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

type PaymentHook = RenderHookResult<ReturnType<typeof useBillingInvoicePayment>, unknown>

const renderPayment = (): PaymentHook =>
  renderHook(() => useBillingInvoicePayment({ onNotPayable: mockOnNotPayable }))

const pay = async (): Promise<PaymentHook> => {
  const hook = renderPayment()

  await act(() => hook.result.current.payInvoice(INVOICE))

  return hook
}

describe('useBillingInvoicePayment', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN billing-accounts answers a payment link', () => {
    it('THEN should send the browser to Stripe Checkout, the row still pending', async () => {
      mockCreateBillingInvoicePaymentUrl.mockResolvedValue(PAYMENT_URL)

      const { result } = await pay()

      expect(mockCreateBillingInvoicePaymentUrl).toHaveBeenCalledWith('production-id', 'invoice-id')
      expect(mockOpenStripeCheckout).toHaveBeenCalledWith(PAYMENT_URL)
      expect(mockAddToast).not.toHaveBeenCalled()
      expect(result.current.isPayingInvoice(INVOICE.lagoId)).toBe(true)
      expect(result.current.isPayingInvoice('other-invoice-id')).toBe(false)
    })

    it('WHEN Pay invoice is clicked again while the first request runs THEN should send one request', async () => {
      let answer: (url: string) => void = () => undefined

      mockCreateBillingInvoicePaymentUrl.mockReturnValueOnce(
        new Promise<string>((resolve) => {
          answer = resolve
        }),
      )

      const { result } = renderPayment()
      let firstClick: Promise<void> = Promise.resolve()

      act(() => {
        firstClick = result.current.payInvoice(INVOICE)
      })

      expect(result.current.isPayingInvoice(INVOICE.lagoId)).toBe(true)

      await act(() => result.current.payInvoice(INVOICE))
      await act(() => result.current.payInvoice({ ...INVOICE, lagoId: 'other-invoice-id' }))
      await act(async () => {
        answer(PAYMENT_URL)
        await firstClick
      })

      expect(mockCreateBillingInvoicePaymentUrl).toHaveBeenCalledTimes(1)
      expect(mockOpenStripeCheckout).toHaveBeenCalledTimes(1)
      expect(mockOpenStripeCheckout).toHaveBeenCalledWith(PAYMENT_URL)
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
      expect(mockOpenStripeCheckout).not.toHaveBeenCalled()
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
      expect(mockOpenStripeCheckout).not.toHaveBeenCalled()
    })

    it.each([
      ['an unknown invoice', apiError(404, 'invoice_not_found')],
      ['a provider failure', apiError(422, 'third_party_error')],
      ['a timeout', new SelfServeTimeoutError('billing-accounts', null)],
    ])(
      'WHEN it fails with %s THEN should show the generic error and let the row be paid again',
      async (_, error) => {
        mockCreateBillingInvoicePaymentUrl
          .mockRejectedValueOnce(error)
          .mockResolvedValueOnce(PAYMENT_URL)

        const { result } = await pay()

        expect(mockAddToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: 'text_17964039123881fdbd3qfuiw',
        })
        expect(mockOnNotPayable).not.toHaveBeenCalled()
        expect(mockOpenStripeCheckout).not.toHaveBeenCalled()
        expect(result.current.isPayingInvoice(INVOICE.lagoId)).toBe(false)

        await act(() => result.current.payInvoice(INVOICE))

        expect(mockCreateBillingInvoicePaymentUrl).toHaveBeenCalledTimes(2)
        expect(mockOpenStripeCheckout).toHaveBeenCalledWith(PAYMENT_URL)
      },
    )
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
