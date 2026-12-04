import { captureException } from '@sentry/react'
import { z } from 'zod'

import { SelfServeApiError } from '~/core/selfServe/client'
import {
  billingAccountPath,
  getFromBillingAccounts,
  putToBillingAccounts,
  requestBillingAccounts,
} from '~/core/utils/billingAccounts'

import {
  billingInformationResponseSchema,
  checkoutUrlResponseSchema,
  contractResponseSchema,
  currentUsageResponseSchema,
  invoiceDownloadResponseSchema,
  invoicePaymentUrlResponseSchema,
  invoicesResponseSchema,
  paymentMethodsResponseSchema,
  planResponseSchema,
  toBillingInformationFieldErrors,
  toBillingInformationRequestBody,
  walletsResponseSchema,
} from './billingApiSchemas'
import {
  BillingContract,
  BillingCurrentUsage,
  BillingInformation,
  BillingInformationFieldErrors,
  BillingInvoiceDownload,
  BillingInvoicesPage,
  BillingPaymentMethod,
  BillingPlan,
  BillingWallet,
} from './types'

// The codes the Billing page branches on. Any other failure is the block's error state.
export const BillingAccountsErrorCode = {
  contractNotFound: 'contract_not_found',
  invalidPaginationCursor: 'invalid_pagination_cursor',
  invoiceNotFound: 'invoice_not_found',
  invoiceNotPayable: 'invoice_not_payable',
  tooManyProviderRequests: 'too_many_provider_requests',
  concurrencyConflict: 'concurrency_conflict',
  validationErrors: 'validation_errors',
  thirdPartyError: 'third_party_error',
} as const

export class BillingAccountsResponseError extends Error {
  constructor(endpoint: string) {
    super(`billing-accounts answered an unexpected ${endpoint} body`)
    this.name = 'BillingAccountsResponseError'
  }
}

const reportedEndpoints = new Set<string>()

const parseBody = <T>(schema: z.ZodType<T>, body: unknown, endpoint: string): T => {
  const parsed = schema.safeParse(body)

  if (parsed.success) return parsed.data

  if (!reportedEndpoints.has(endpoint)) {
    reportedEndpoints.add(endpoint)
    captureException(new BillingAccountsResponseError(endpoint), {
      tags: { feature: 'billing_page', endpoint },
      extra: { zodIssues: parsed.error.issues },
    })
  }

  throw new BillingAccountsResponseError(endpoint)
}

export const getBillingAccountsErrorCode = (error: unknown): string | null =>
  error instanceof SelfServeApiError ? error.code : null

const nullWithoutContract = async <T>(read: () => Promise<T>): Promise<T | null> => {
  try {
    return await read()
  } catch (error) {
    if (getBillingAccountsErrorCode(error) === BillingAccountsErrorCode.contractNotFound) {
      return null
    }

    throw error
  }
}

const invoicePath = (organizationId: string, invoiceId: string, action: string): string =>
  billingAccountPath(organizationId, `/invoices/${encodeURIComponent(invoiceId)}/${action}`)

export const getBillingContract = (organizationId: string): Promise<BillingContract | null> =>
  nullWithoutContract(async () => {
    const body = await getFromBillingAccounts(billingAccountPath(organizationId, '/contract'))

    return parseBody(contractResponseSchema, body, 'contract')
  })

export const getBillingPlan = (organizationId: string): Promise<BillingPlan | null> =>
  nullWithoutContract(async () => {
    const body = await getFromBillingAccounts(billingAccountPath(organizationId, '/plan'))

    return parseBody(planResponseSchema, body, 'plan')
  })

export const getBillingInvoices = async (
  organizationId: string,
  { searchTerm, cursor }: { searchTerm?: string; cursor?: string } = {},
): Promise<BillingInvoicesPage> => {
  const body = await getFromBillingAccounts(billingAccountPath(organizationId, '/invoices'), {
    search_term: searchTerm || undefined,
    cursor,
  })

  return parseBody(invoicesResponseSchema, body, 'invoices')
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

  return parseBody(invoiceDownloadResponseSchema, response.body, 'invoice download')
}

export const createBillingInvoicePaymentUrl = async (
  organizationId: string,
  invoiceId: string,
): Promise<string> => {
  const response = await requestBillingAccounts({
    method: 'POST',
    path: invoicePath(organizationId, invoiceId, 'payment_url'),
  })

  return parseBody(invoicePaymentUrlResponseSchema, response.body, 'invoice payment url')
}

export const getBillingWallets = async (organizationId: string): Promise<BillingWallet[]> => {
  const body = await getFromBillingAccounts(billingAccountPath(organizationId, '/wallets'))

  return parseBody(walletsResponseSchema, body, 'wallets')
}

export const getBillingCurrentUsage = async (
  organizationId: string,
): Promise<BillingCurrentUsage> => {
  const body = await getFromBillingAccounts(billingAccountPath(organizationId, '/current_usage'))

  return parseBody(currentUsageResponseSchema, body, 'current usage')
}

export const getBillingInformation = async (
  organizationId: string,
): Promise<BillingInformation> => {
  const body = await getFromBillingAccounts(
    billingAccountPath(organizationId, '/billing_information'),
  )

  return parseBody(billingInformationResponseSchema, body, 'billing information')
}

export const updateBillingInformation = async (
  organizationId: string,
  information: BillingInformation,
): Promise<BillingInformation> => {
  const body = await putToBillingAccounts(
    billingAccountPath(organizationId, '/billing_information'),
    toBillingInformationRequestBody(information),
  )

  return parseBody(billingInformationResponseSchema, body, 'billing information')
}

// The error codes of each field the update refused, or null when it failed for another reason.
export const getBillingInformationFieldErrors = (
  error: unknown,
): BillingInformationFieldErrors | null => {
  if (
    !(error instanceof SelfServeApiError) ||
    error.code !== BillingAccountsErrorCode.validationErrors
  ) {
    return null
  }

  return toBillingInformationFieldErrors(error.errorDetails)
}

export const getBillingPaymentMethods = async (
  organizationId: string,
): Promise<BillingPaymentMethod[]> => {
  const body = await getFromBillingAccounts(billingAccountPath(organizationId, '/payment_methods'))

  return parseBody(paymentMethodsResponseSchema, body, 'payment methods')
}

export const createBillingPaymentMethodCheckoutUrl = async (
  organizationId: string,
): Promise<string> => {
  const response = await requestBillingAccounts({
    method: 'POST',
    path: billingAccountPath(organizationId, '/payment_methods/checkout_url'),
  })

  return parseBody(checkoutUrlResponseSchema, response.body, 'payment method checkout url')
}
