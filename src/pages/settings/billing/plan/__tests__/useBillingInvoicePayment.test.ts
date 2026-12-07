import { act, renderHook, RenderHookResult } from '@testing-library/react'

import { SelfServeApiError, SelfServeTimeoutError } from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'

import { BillingInvoice } from '../../common/types'
import { useBillingInvoicePayment } from '../useBillingInvoicePayment'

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
  openStripeCheckout: (...args: unknown[]) => mockOpenStripeCheckout(...args),
}))

const PAYMENT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123'

const INVOICE: BillingInvoice = {
  lago_id: 'invoice-id',
  number: 'LAG-005',
  issuing_date: '2026-10-11',
  total_amount_cents: 12635,
  currency: CurrencyEnum.Usd,
  payment_status: 'overdue',
}

const apiError = (status: number, code: string, errorDetails: unknown = null): SelfServeApiError =>
  new SelfServeApiError({ serviceName: 'billing-accounts', status, code, errorDetails })

type PaymentHook = RenderHookResult<ReturnType<typeof useBillingInvoicePayment>, unknown>

const renderPayment = (): PaymentHook =>
  renderHook(() => useBillingInvoicePayment({ onNotPayable: mockOnNotPayable }))

const pay = async (): Promise<void> => {
  const { result } = renderPayment()

  await act(() => result.current.payInvoice(INVOICE))
}

describe('useBillingInvoicePayment', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN billing-accounts answers a payment link', () => {
    it('THEN should store the Pay invoice intent and send the browser to Stripe Checkout', async () => {
      mockCreateBillingInvoicePaymentUrl.mockResolvedValue(PAYMENT_URL)

      await pay()

      expect(mockCreateBillingInvoicePaymentUrl).toHaveBeenCalledWith('production-id', 'invoice-id')
      expect(mockOpenStripeCheckout).toHaveBeenCalledWith(PAYMENT_URL, {
        kind: 'payInvoice',
        organizationId: 'production-id',
        invoiceId: 'invoice-id',
        invoiceNumber: 'LAG-005',
      })
      expect(mockAddToast).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the payment link is being requested', () => {
    it('THEN should show the invoice as pending and ignore a second click', async () => {
      let answer: (url: string) => void = () => undefined

      mockCreateBillingInvoicePaymentUrl.mockReturnValue(
        new Promise<string>((resolve) => {
          answer = resolve
        }),
      )

      const { result } = renderPayment()

      act(() => {
        void result.current.payInvoice(INVOICE)
        void result.current.payInvoice(INVOICE)
      })

      expect(result.current.isPayingInvoice(INVOICE.lago_id)).toBe(true)

      await act(async () => answer(PAYMENT_URL))

      expect(mockCreateBillingInvoicePaymentUrl).toHaveBeenCalledTimes(1)
      expect(mockOpenStripeCheckout).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN billing-accounts refuses the payment', () => {
    it('WHEN the invoice is no longer payable THEN should show the error and reload the list', async () => {
      mockCreateBillingInvoicePaymentUrl.mockRejectedValue(
        apiError(422, 'validation_errors', { base: ['invoice_not_payable'] }),
      )

      await pay()

      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: 'text_17964039123881fdbd3qfuiw',
      })
      expect(mockOnNotPayable).toHaveBeenCalledTimes(1)
      expect(mockOpenStripeCheckout).not.toHaveBeenCalled()
    })

    it.each([
      ['an unknown invoice', apiError(404, 'invoice_not_found')],
      ['a provider failure', apiError(422, 'third_party_error')],
      ['a timeout', new SelfServeTimeoutError('billing-accounts', null)],
    ])(
      'WHEN it fails with %s THEN should show the error toast and stay on the page',
      async (_, error) => {
        mockCreateBillingInvoicePaymentUrl.mockRejectedValue(error)

        await pay()

        expect(mockAddToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: 'text_17964039123881fdbd3qfuiw',
        })
        expect(mockOnNotPayable).not.toHaveBeenCalled()
        expect(mockOpenStripeCheckout).not.toHaveBeenCalled()
      },
    )
  })
})
