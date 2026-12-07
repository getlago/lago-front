const BILLING_RETURN_INTENT_KEY = 'billingReturnIntent'

export type BillingCheckout =
  | { kind: 'addCard'; organizationId: string; paymentMethodIds: string[] }
  | { kind: 'payInvoice'; organizationId: string; invoiceId: string; invoiceNumber: string }

export const storeBillingReturnIntent = (checkout: BillingCheckout): void => {
  sessionStorage.setItem(
    BILLING_RETURN_INTENT_KEY,
    JSON.stringify({ ...checkout, leftAt: Date.now() }),
  )
}
