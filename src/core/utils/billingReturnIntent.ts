const BILLING_RETURN_INTENT_KEY = 'billingReturnIntent'

// Stripe Checkout sessions and lago-api payment links expire within 24 hours, and a user who backs
// out of Stripe leaves an intent behind.
const BILLING_RETURN_INTENT_TTL_MS = 24 * 60 * 60 * 1000

export type BillingCheckout =
  | { kind: 'addCard'; organizationId: string; paymentMethodIds: string[] }
  | { kind: 'payInvoice'; organizationId: string; invoiceId: string; invoiceNumber: string }

export type BillingReturnIntent = BillingCheckout & { leftAt: number }

export type BillingReturnState = { billingReturn?: BillingReturnIntent } | null

export const storeBillingReturnIntent = (checkout: BillingCheckout): void => {
  sessionStorage.setItem(
    BILLING_RETURN_INTENT_KEY,
    JSON.stringify({ ...checkout, leftAt: Date.now() }),
  )
}

export const takeBillingReturnIntent = (): BillingReturnIntent | null => {
  const stored = sessionStorage.getItem(BILLING_RETURN_INTENT_KEY)

  sessionStorage.removeItem(BILLING_RETURN_INTENT_KEY)

  if (!stored) return null

  let intent: BillingReturnIntent | null

  try {
    intent = JSON.parse(stored)
  } catch {
    return null
  }

  if (typeof intent?.leftAt !== 'number') return null

  return Date.now() - intent.leftAt < BILLING_RETURN_INTENT_TTL_MS ? intent : null
}
