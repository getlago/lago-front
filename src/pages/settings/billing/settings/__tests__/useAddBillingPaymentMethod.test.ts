import { act, renderHook } from '@testing-library/react'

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
  openStripeCheckout: (...args: unknown[]) => mockOpenStripeCheckout(...args),
}))

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123'
const LISTED_CARD_IDS = ['card-id']

describe('useAddBillingPaymentMethod', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN a click on Add card', () => {
    it('THEN should open Stripe Checkout and stay loading while the browser leaves', async () => {
      mockCreateBillingPaymentMethodCheckoutUrl.mockResolvedValue(CHECKOUT_URL)

      const { result } = renderHook(() => useAddBillingPaymentMethod())

      await act(() => result.current.addPaymentMethod(LISTED_CARD_IDS))

      expect(mockCreateBillingPaymentMethodCheckoutUrl).toHaveBeenCalledWith('production-id')
      expect(mockOpenStripeCheckout).toHaveBeenCalledWith(CHECKOUT_URL, {
        kind: 'addCard',
        organizationId: 'production-id',
        paymentMethodIds: LISTED_CARD_IDS,
      })
      expect(result.current.isOpeningCheckout).toBe(true)
    })

    it('WHEN clicked twice before the first answer THEN should ask for one checkout only', async () => {
      mockCreateBillingPaymentMethodCheckoutUrl.mockResolvedValue(CHECKOUT_URL)

      const { result } = renderHook(() => useAddBillingPaymentMethod())

      await act(() =>
        Promise.all([
          result.current.addPaymentMethod(LISTED_CARD_IDS),
          result.current.addPaymentMethod(LISTED_CARD_IDS),
        ]),
      )

      expect(mockCreateBillingPaymentMethodCheckoutUrl).toHaveBeenCalledTimes(1)
      expect(mockOpenStripeCheckout).toHaveBeenCalledTimes(1)
    })

    it('WHEN billing-accounts fails THEN should show the error and allow another try', async () => {
      mockCreateBillingPaymentMethodCheckoutUrl
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValueOnce(CHECKOUT_URL)

      const { result } = renderHook(() => useAddBillingPaymentMethod())

      await act(() => result.current.addPaymentMethod(LISTED_CARD_IDS))

      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: 'text_1796405859947dbe2udb8rkg',
      })
      expect(result.current.isOpeningCheckout).toBe(false)

      await act(() => result.current.addPaymentMethod(LISTED_CARD_IDS))

      expect(mockOpenStripeCheckout).toHaveBeenCalledWith(CHECKOUT_URL, expect.anything())
    })
  })
})
