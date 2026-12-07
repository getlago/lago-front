import { act, renderHook } from '@testing-library/react'

import { SelfServeApiError } from '~/core/selfServe/client'

import { useAddBillingPaymentMethod } from '../useAddBillingPaymentMethod'

const mockCreateBillingPaymentMethodCheckoutUrl = jest.fn()
const mockOpenStripeCheckout = jest.fn()
const mockAddToast = jest.fn()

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
  createBillingPaymentMethodCheckoutUrl: (...args: unknown[]) =>
    mockCreateBillingPaymentMethodCheckoutUrl(...args),
}))

jest.mock('../../common/openStripeCheckout', () => ({
  openStripeCheckout: (url: string) => mockOpenStripeCheckout(url),
}))

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_setup'

describe('useAddBillingPaymentMethod', () => {
  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN billing-accounts answers a checkout link', () => {
    beforeEach(() => {
      mockCreateBillingPaymentMethodCheckoutUrl.mockResolvedValue(CHECKOUT_URL)
    })

    it('THEN should open Stripe Checkout and keep loading', async () => {
      const { result } = renderHook(() => useAddBillingPaymentMethod())

      await act(() => result.current.addPaymentMethod())

      expect(mockCreateBillingPaymentMethodCheckoutUrl).toHaveBeenCalledWith('production-id')
      expect(mockOpenStripeCheckout).toHaveBeenCalledWith(CHECKOUT_URL)
      expect(result.current.isOpeningCheckout).toBe(true)
      expect(mockAddToast).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN billing-accounts refuses the checkout', () => {
    it('THEN should show the error toast, stay on the page and stop loading', async () => {
      mockCreateBillingPaymentMethodCheckoutUrl.mockRejectedValue(
        new SelfServeApiError({
          serviceName: 'billing-accounts',
          status: 422,
          code: 'third_party_error',
          errorDetails: null,
        }),
      )

      const { result } = renderHook(() => useAddBillingPaymentMethod())

      await act(() => result.current.addPaymentMethod())

      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: 'text_1796405859947dbe2udb8rkg',
      })
      expect(mockOpenStripeCheckout).not.toHaveBeenCalled()
      expect(result.current.isOpeningCheckout).toBe(false)
    })
  })
})
