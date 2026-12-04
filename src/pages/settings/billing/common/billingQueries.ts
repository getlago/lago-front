import {
  getBillingContract,
  getBillingCurrentUsage,
  getBillingInformation,
  getBillingPaymentMethods,
  getBillingPlan,
  getBillingWallets,
} from './billingApi'
import {
  BillingContract,
  BillingCurrentUsage,
  BillingInformation,
  BillingPaymentMethod,
  BillingPlan,
  BillingWallet,
} from './types'
import { BillingQueryResult, useBillingQuery } from './useBillingQuery'

// `null`: the organization has no contract yet, which the block shows as its empty state.
export const useBillingContract = (): BillingQueryResult<BillingContract | null> =>
  useBillingQuery(getBillingContract)

export const useBillingPlan = (): BillingQueryResult<BillingPlan | null> =>
  useBillingQuery(getBillingPlan)

export const useBillingWallets = (): BillingQueryResult<BillingWallet[]> =>
  useBillingQuery(getBillingWallets)

export const useBillingCurrentUsage = (): BillingQueryResult<BillingCurrentUsage> =>
  useBillingQuery(getBillingCurrentUsage)

export const useBillingInformation = (): BillingQueryResult<BillingInformation> =>
  useBillingQuery(getBillingInformation)

export const useBillingPaymentMethods = (): BillingQueryResult<BillingPaymentMethod[]> =>
  useBillingQuery(getBillingPaymentMethods)
