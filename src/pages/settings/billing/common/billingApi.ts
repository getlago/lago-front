import { SelfServeApiError } from '~/core/selfServe/client'
import {
  billingAccountPath,
  getFromBillingAccounts,
  putToBillingAccounts,
  requestBillingAccounts,
} from '~/core/utils/billingAccounts'

import {
  BillingContract,
  BillingCurrentUsage,
  BillingInformation,
  BillingInvoiceDownload,
  BillingInvoicesPage,
  BillingPaymentMethod,
  BillingPlan,
  BillingWallet,
} from './types'

export const BillingAccountsErrorCode = {
  validationErrors: 'validation_errors',
} as const

// billing-accounts refuses a request with 422 validation_errors and the reasons by field.
export const hasBillingAccountsValidationError = (
  error: unknown,
  field: string,
  reason: string,
): boolean => {
  if (!(error instanceof SelfServeApiError)) return false
  if (error.code !== BillingAccountsErrorCode.validationErrors) return false

  const reasons = (error.errorDetails as Record<string, unknown> | null)?.[field]

  return Array.isArray(reasons) && reasons.includes(reason)
}

// Each route below answers with a JSON object holding a known field. An empty or malformed 2xx
// body must end in the block's error state, not in a crash while rendering it.
const readField = <T>(body: unknown, field: string): T => {
  if (typeof body !== 'object' || body === null || !(field in body)) {
    throw new Error(`billing-accounts answered without \`${field}\``)
  }

  return (body as Record<string, T>)[field]
}

const getField = async <T>(path: string, field: string): Promise<T> =>
  readField<T>(await getFromBillingAccounts(path), field)

const invoicePath = (organizationId: string, invoiceId: string, action: string): string =>
  billingAccountPath(organizationId, `/invoices/${encodeURIComponent(invoiceId)}/${action}`)

// `null` while the account has no plan yet.
export const getBillingContract = async (
  organizationId: string,
): Promise<BillingContract | null> => {
  return getField<BillingContract | null>(
    billingAccountPath(organizationId, '/contract'),
    'contract',
  )
}

export const getBillingPlan = async (organizationId: string): Promise<BillingPlan> => {
  const categories = await getField<BillingPlan['categories']>(
    billingAccountPath(organizationId, '/plan'),
    'categories',
  )

  return { categories }
}

export const getBillingInvoices = async (
  organizationId: string,
  { searchTerm, cursor }: { searchTerm?: string; cursor?: string } = {},
): Promise<BillingInvoicesPage> => {
  const body = await getFromBillingAccounts(billingAccountPath(organizationId, '/invoices'), {
    search_term: searchTerm,
    cursor,
  })

  return {
    invoices: readField<BillingInvoicesPage['invoices']>(body, 'invoices'),
    meta: readField<BillingInvoicesPage['meta']>(body, 'meta'),
  }
}

export const requestBillingInvoiceDownload = async (
  organizationId: string,
  invoiceId: string,
): Promise<BillingInvoiceDownload> => {
  const response = await requestBillingAccounts({
    method: 'POST',
    path: invoicePath(organizationId, invoiceId, 'download'),
  })

  if (response.status === 202) return { status: 'generating' }

  return { status: 'ready', pdfUrl: readField<string>(response.body, 'pdf_url') }
}

export const createBillingInvoicePaymentUrl = async (
  organizationId: string,
  invoiceId: string,
): Promise<string> => {
  const response = await requestBillingAccounts({
    method: 'POST',
    path: invoicePath(organizationId, invoiceId, 'payment_url'),
  })

  return readField<string>(response.body, 'payment_url')
}

export const getBillingWallets = async (organizationId: string): Promise<BillingWallet[]> => {
  return getField<BillingWallet[]>(billingAccountPath(organizationId, '/wallets'), 'wallets')
}

export const getBillingCurrentUsage = async (
  organizationId: string,
): Promise<BillingCurrentUsage> => {
  return getField<BillingCurrentUsage>(
    billingAccountPath(organizationId, '/current_usage'),
    'current_usage',
  )
}

export const getBillingInformation = async (
  organizationId: string,
): Promise<BillingInformation> => {
  return getField<BillingInformation>(
    billingAccountPath(organizationId, '/billing_information'),
    'billing_information',
  )
}

export const updateBillingInformation = async (
  organizationId: string,
  information: BillingInformation,
): Promise<BillingInformation> => {
  const body = await putToBillingAccounts(
    billingAccountPath(organizationId, '/billing_information'),
    { billing_information: information },
  )

  return readField<BillingInformation>(body, 'billing_information')
}

export const getBillingPaymentMethods = async (
  organizationId: string,
): Promise<BillingPaymentMethod[]> => {
  return getField<BillingPaymentMethod[]>(
    billingAccountPath(organizationId, '/payment_methods'),
    'payment_methods',
  )
}

export const createBillingPaymentMethodCheckoutUrl = async (
  organizationId: string,
): Promise<string> => {
  const response = await requestBillingAccounts({
    method: 'POST',
    path: billingAccountPath(organizationId, '/payment_methods/checkout_url'),
  })

  return readField<string>(response.body, 'checkout_url')
}
