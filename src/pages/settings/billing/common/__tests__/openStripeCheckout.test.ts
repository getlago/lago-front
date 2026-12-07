import { BillingCheckout, takeBillingReturnIntent } from '~/core/utils/billingReturnIntent'

import { openStripeCheckout } from '../openStripeCheckout'

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/session-id'
const LEFT_AT = new Date('2026-12-07T10:00:00Z').getTime()

const ADD_CARD: BillingCheckout = {
  kind: 'addCard',
  organizationId: 'organization-id',
  paymentMethodIds: ['card-id'],
}

// jsdom locks `window.location`; its methods can only be stubbed on the implementation object.
const getLocationImpl = (): Location => {
  const implSymbol = Object.getOwnPropertySymbols(window.location).find(
    (symbol) => symbol.description === 'impl',
  ) as symbol

  return (window.location as unknown as Record<symbol, Location>)[implSymbol]
}

describe('openStripeCheckout', () => {
  it('should store the return intent and go to Stripe Checkout', () => {
    const mockAssign = jest.spyOn(getLocationImpl(), 'assign').mockImplementation(() => undefined)
    const dateNow = jest.spyOn(Date, 'now').mockReturnValue(LEFT_AT)

    openStripeCheckout(CHECKOUT_URL, ADD_CARD)

    expect(takeBillingReturnIntent()).toEqual({ ...ADD_CARD, leftAt: LEFT_AT })
    expect(mockAssign).toHaveBeenCalledWith(CHECKOUT_URL)

    mockAssign.mockRestore()
    dateNow.mockRestore()
  })
})
