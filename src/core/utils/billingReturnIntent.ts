import { z } from 'zod'

const BILLING_RETURN_INTENT_KEY = 'billingReturnIntent'

// Stripe Checkout sessions and lago-api payment links expire within 24 hours, and a user who backs
// out of Stripe leaves an intent behind.
const BILLING_RETURN_INTENT_TTL_MS = 24 * 60 * 60 * 1000

const billingCheckoutSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('addCard'),
    organizationId: z.string(),
    paymentMethodIds: z.array(z.string()),
  }),
  z.object({
    kind: z.literal('payInvoice'),
    organizationId: z.string(),
    invoiceId: z.string(),
  }),
])

const billingReturnIntentSchema = billingCheckoutSchema.and(z.object({ leftAt: z.number() }))

export type BillingCheckout = z.infer<typeof billingCheckoutSchema>

export type BillingReturnIntent = z.infer<typeof billingReturnIntentSchema>

export type BillingReturnState = { billingReturn?: BillingReturnIntent } | null

export const storeBillingReturnIntent = (checkout: BillingCheckout): void => {
  try {
    sessionStorage.setItem(
      BILLING_RETURN_INTENT_KEY,
      JSON.stringify({ ...checkout, leftAt: Date.now() }),
    )
  } catch {
    // sessionStorage unavailable (blocked, sandboxed): the return then lands as without an intent
  }
}

export const clearBillingReturnIntent = (): void => {
  try {
    sessionStorage.removeItem(BILLING_RETURN_INTENT_KEY)
  } catch {
    // sessionStorage unavailable: there is no intent to clear
  }
}

export const takeBillingReturnIntent = (): BillingReturnIntent | null => {
  try {
    const stored = sessionStorage.getItem(BILLING_RETURN_INTENT_KEY)

    sessionStorage.removeItem(BILLING_RETURN_INTENT_KEY)

    const parsed = billingReturnIntentSchema.safeParse(JSON.parse(stored ?? 'null'))

    if (!parsed.success) return null

    return Date.now() - parsed.data.leftAt < BILLING_RETURN_INTENT_TTL_MS ? parsed.data : null
  } catch {
    return null
  }
}
