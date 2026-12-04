import { getLocationImpl } from '~/test-utils/windowLocation'

import { openStripeCheckout } from '../openStripeCheckout'

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123'

const showPage = (persisted: boolean): void => {
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }))
}

describe('openStripeCheckout', () => {
  let mockAssign: jest.SpyInstance
  let mockReload: jest.SpyInstance

  beforeEach(() => {
    mockAssign = jest.spyOn(getLocationImpl(), 'assign').mockImplementation(() => undefined)
    mockReload = jest.spyOn(getLocationImpl(), 'reload').mockImplementation(() => undefined)
  })

  afterEach(() => {
    // Consumes the one-shot listener a test leaves on `window`, so it cannot reload in the next one.
    showPage(false)
    jest.restoreAllMocks()
  })

  it('THEN should send the browser to the checkout in the same tab', () => {
    openStripeCheckout(CHECKOUT_URL)

    expect(mockAssign).toHaveBeenCalledWith(CHECKOUT_URL)
    expect(mockReload).not.toHaveBeenCalled()
  })

  describe('WHEN the browser restores the page from the back-forward cache', () => {
    it('THEN should reload it once', () => {
      openStripeCheckout(CHECKOUT_URL)
      showPage(true)
      showPage(true)

      expect(mockReload).toHaveBeenCalledTimes(1)
    })
  })

  describe('WHEN the page is shown again without the back-forward cache', () => {
    it('THEN should not reload it', () => {
      openStripeCheckout(CHECKOUT_URL)
      showPage(false)
      showPage(true)

      expect(mockReload).not.toHaveBeenCalled()
    })
  })
})
