import { BillingCheckout, storeBillingReturnIntent } from '~/core/utils/billingReturnIntent'

export const openStripeCheckout = (checkoutUrl: string, checkout: BillingCheckout): void => {
  storeBillingReturnIntent(checkout)
  // A page restored from the back-forward cache would keep its button loading forever.
  window.addEventListener(
    'pageshow',
    (event) => {
      if (event.persisted) window.location.reload()
    },
    { once: true },
  )
  window.location.assign(checkoutUrl)
}
