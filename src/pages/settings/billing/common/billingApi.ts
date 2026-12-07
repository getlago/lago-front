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

const invoicePath = (organizationId: string, invoiceId: string, action: string): string =>
  billingAccountPath(organizationId, `/invoices/${encodeURIComponent(invoiceId)}/${action}`)

export const getBillingContract = async (organizationId: string): Promise<BillingContract> => {
  const { contract } = await getFromBillingAccounts<{ contract: BillingContract }>(
    billingAccountPath(organizationId, '/contract'),
  )

  return contract
}

export const getBillingPlan = async (organizationId: string): Promise<BillingPlan> => {
  return getFromBillingAccounts<BillingPlan>(billingAccountPath(organizationId, '/plan'))
}

export const getBillingInvoices = (
  organizationId: string,
  { searchTerm, cursor }: { searchTerm?: string; cursor?: string } = {},
): Promise<BillingInvoicesPage> =>
  getFromBillingAccounts<BillingInvoicesPage>(billingAccountPath(organizationId, '/invoices'), {
    search_term: searchTerm,
    cursor,
  })

export const requestBillingInvoiceDownload = async (
  organizationId: string,
  invoiceId: string,
): Promise<BillingInvoiceDownload> => {
  const response = await requestBillingAccounts<{ pdf_url: string }>({
    method: 'POST',
    path: invoicePath(organizationId, invoiceId, 'download'),
  })

  if (response.status === 202) return { status: 'generating' }

  return { status: 'ready', pdfUrl: response.body.pdf_url }
}

export const createBillingInvoicePaymentUrl = async (
  organizationId: string,
  invoiceId: string,
): Promise<string> => {
  const response = await requestBillingAccounts<{ payment_url: string }>({
    method: 'POST',
    path: invoicePath(organizationId, invoiceId, 'payment_url'),
  })

  return response.body.payment_url
}

export const getBillingWallets = async (organizationId: string): Promise<BillingWallet[]> => {
  const { wallets } = await getFromBillingAccounts<{ wallets: BillingWallet[] }>(
    billingAccountPath(organizationId, '/wallets'),
  )

  return wallets
}

export const getBillingCurrentUsage = async (
  organizationId: string,
): Promise<BillingCurrentUsage> => {
  const { current_usage: currentUsage } = await getFromBillingAccounts<{
    current_usage: BillingCurrentUsage
  }>(billingAccountPath(organizationId, '/current_usage'))

  return currentUsage
}

export const getBillingInformation = async (
  organizationId: string,
): Promise<BillingInformation> => {
  const { billing_information: information } = await getFromBillingAccounts<{
    billing_information: BillingInformation
  }>(billingAccountPath(organizationId, '/billing_information'))

  return information
}

export const updateBillingInformation = async (
  organizationId: string,
  information: BillingInformation,
): Promise<BillingInformation> => {
  const { billing_information: saved } = await putToBillingAccounts<{
    billing_information: BillingInformation
  }>(billingAccountPath(organizationId, '/billing_information'), {
    billing_information: information,
  })

  return saved
}

export const getBillingPaymentMethods = async (
  organizationId: string,
): Promise<BillingPaymentMethod[]> => {
  const { payment_methods: paymentMethods } = await getFromBillingAccounts<{
    payment_methods: BillingPaymentMethod[]
  }>(billingAccountPath(organizationId, '/payment_methods'))

  return paymentMethods
}

export const createBillingPaymentMethodCheckoutUrl = async (
  organizationId: string,
): Promise<string> => {
  const response = await requestBillingAccounts<{ checkout_url: string }>({
    method: 'POST',
    path: billingAccountPath(organizationId, '/payment_methods/checkout_url'),
  })

  return response.body.checkout_url
}
