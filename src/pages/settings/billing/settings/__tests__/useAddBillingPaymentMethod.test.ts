import { act, renderHook } from '@testing-library/react'

import { SelfServeApiError } from '~/core/selfServe/client'

import { useAddBillingPaymentMethod } from '../useAddBillingPaymentMethod'

const mockCreateBillingPaymentMethodCheckoutUrl = jest.fn()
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

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_setup'

// jsdom locks `window.location`; its methods can only be stubbed on the implementation object.
const getLocationImpl = (): Location => {
  const implSymbol = Object.getOwnPropertySymbols(window.location).find(
    (symbol) => symbol.description === 'impl',
  ) as symbol

  return (window.location as unknown as Record<symbol, Location>)[implSymbol]
}

const showPage = ({ persisted }: { persisted: boolean }): void => {
  const event = new Event('pageshow')

  Object.defineProperty(event, 'persisted', { value: persisted })
  window.dispatchEvent(event)
}

describe('useAddBillingPaymentMethod', () => {
  let mockAssign: jest.SpyInstance
  let mockReload: jest.SpyInstance

  beforeEach(() => {
    jest.resetAllMocks()
    mockAssign = jest.spyOn(getLocationImpl(), 'assign').mockImplementation(() => undefined)
    mockReload = jest.spyOn(getLocationImpl(), 'reload').mockImplementation(() => undefined)
  })

  afterEach(() => {
    // Runs the `once` pageshow listener a test left behind, so it cannot reload in the next one.
    showPage({ persisted: false })
    jest.restoreAllMocks()
  })

  describe('GIVEN billing-accounts answers a checkout link', () => {
    beforeEach(() => {
      mockCreateBillingPaymentMethodCheckoutUrl.mockResolvedValue(CHECKOUT_URL)
    })

    it('THEN should send the browser to Stripe Checkout in the same tab, still loading', async () => {
      const { result } = renderHook(() => useAddBillingPaymentMethod())

      await act(() => result.current.addPaymentMethod())

      expect(mockCreateBillingPaymentMethodCheckoutUrl).toHaveBeenCalledWith('production-id')
      expect(mockAssign).toHaveBeenCalledWith(CHECKOUT_URL)
      expect(result.current.isOpeningCheckout).toBe(true)
      expect(mockAddToast).not.toHaveBeenCalled()
    })

    it('WHEN the page comes back from the back-forward cache THEN should reload it', async () => {
      const { result } = renderHook(() => useAddBillingPaymentMethod())

      await act(() => result.current.addPaymentMethod())
      showPage({ persisted: true })

      expect(mockReload).toHaveBeenCalledTimes(1)
    })

    it('WHEN the page shows without the cache THEN should not reload it', async () => {
      const { result } = renderHook(() => useAddBillingPaymentMethod())

      await act(() => result.current.addPaymentMethod())
      showPage({ persisted: false })

      expect(mockReload).not.toHaveBeenCalled()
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
      expect(mockAssign).not.toHaveBeenCalled()
      expect(result.current.isOpeningCheckout).toBe(false)
    })
  })
})
