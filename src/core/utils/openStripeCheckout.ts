// A page restored from the back-forward cache would keep its loading state forever.
export const openStripeCheckout = (checkoutUrl: string): void => {
  window.addEventListener(
    'pageshow',
    (event) => {
      if (event.persisted) window.location.reload()
    },
    { once: true },
  )
  window.location.assign(checkoutUrl)
}
