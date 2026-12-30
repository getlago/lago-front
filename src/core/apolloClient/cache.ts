import { FieldPolicy, InMemoryCache } from '@apollo/client'

import { Event } from '~/generated/graphql'

import { createPaginatedFieldPolicy, createSinglePageFieldPolicy } from './cacheHelpers'

// Every root query field consumed via fetchMore needs a merge policy here, otherwise
// page-2 results are stored under a page-specific storeFieldName and the list silently
// stops. Guarded by __tests__/cache.test.ts.
//
// `createSinglePageFieldPolicy()` = NUMBERED pagination (replace pages, one page shown at
// a time — the list is wrapped in `<PaginatedContent>` / renders a `<Pagination>` control).
// `createPaginatedFieldPolicy()` = legacy infinite scroll (append pages). Only fields with
// no numbered-pagination consumer remain on the append policy.
export const queryFieldPolicies: Record<string, FieldPolicy> = {
  // Numbered pagination — replace pages instead of appending (migrated off infinite scroll)
  activityLogs: createSinglePageFieldPolicy(),
  addOns: createSinglePageFieldPolicy(),
  adminAuditLogs: createSinglePageFieldPolicy(),
  adminOrganizations: createSinglePageFieldPolicy(),
  apiKeys: createSinglePageFieldPolicy(),
  appliedCoupons: createSinglePageFieldPolicy(),
  billableMetrics: createSinglePageFieldPolicy(),
  catalogPlans: createSinglePageFieldPolicy(),
  contractAlerts: createSinglePageFieldPolicy(),
  contractAppliedRateCards: createSinglePageFieldPolicy(),
  contractUsages: createSinglePageFieldPolicy(),
  contractWalletAlerts: createSinglePageFieldPolicy(),
  contractWalletConsumptions: createSinglePageFieldPolicy(),
  contractWalletTransactions: createSinglePageFieldPolicy(),
  contractWalletCreditAllocations: createSinglePageFieldPolicy(),
  contractWallets: createSinglePageFieldPolicy(),
  contracts: createSinglePageFieldPolicy(),
  coupons: createSinglePageFieldPolicy(),
  creditNotes: createSinglePageFieldPolicy(),
  customerInvoices: createSinglePageFieldPolicy(),
  customers: createSinglePageFieldPolicy(),
  dunningCampaigns: createSinglePageFieldPolicy(),
  events: createSinglePageFieldPolicy(),
  features: createSinglePageFieldPolicy(),
  invites: createSinglePageFieldPolicy(),
  invoiceCreditNotes: createSinglePageFieldPolicy(),
  invoiceCustomSections: createSinglePageFieldPolicy(),
  invoiceProductFees: createSinglePageFieldPolicy(),
  invoices: createSinglePageFieldPolicy(),
  memberships: createSinglePageFieldPolicy(),
  orderForms: createSinglePageFieldPolicy(),
  orders: createSinglePageFieldPolicy(),
  payments: createSinglePageFieldPolicy(),
  planAppliedRateCards: createSinglePageFieldPolicy(),
  planWalletAlerts: createSinglePageFieldPolicy(),
  planWalletCreditAllocations: createSinglePageFieldPolicy(),
  planWallets: createSinglePageFieldPolicy(),
  plans: createSinglePageFieldPolicy(),
  pricingUnits: createSinglePageFieldPolicy(),
  productCategories: createSinglePageFieldPolicy(),
  products: createSinglePageFieldPolicy(),
  productFilters: createSinglePageFieldPolicy(),
  quotes: createSinglePageFieldPolicy(),
  rateCardRates: createSinglePageFieldPolicy(),
  rateCards: createSinglePageFieldPolicy(),
  realtimeUsageBillableMetrics: createSinglePageFieldPolicy(),
  realtimeUsageDimensions: createSinglePageFieldPolicy(),
  subscriptions: createSinglePageFieldPolicy(),
  taxes: createSinglePageFieldPolicy(),
  usageAttributionTypes: createSinglePageFieldPolicy(),
  wallets: createSinglePageFieldPolicy(),
  walletTransactions: createSinglePageFieldPolicy(),
  walletTransactionFundings: createSinglePageFieldPolicy(),
  walletTransactionConsumptions: createSinglePageFieldPolicy(),
  webhooks: createSinglePageFieldPolicy(),

  // Not yet migrated to numbered pagination — still append (infinite scroll)
  webhook: createPaginatedFieldPolicy(),
  webhookEndpoint: createPaginatedFieldPolicy(),

  // Queries where ALL invocations share the same cache (no arg-based separation).
  // Numbered pagination → replace pages (keep keyArgs:false, replace merge in place).
  apiLogs: {
    keyArgs: false,
    merge: (_existing, incoming) => incoming,
  },
  securityLogs: {
    keyArgs: false,
    merge: (_existing, incoming) => incoming,
  },
  customerPortalInvoices: {
    keyArgs: false,
    merge: (_existing, incoming) => incoming,
  },
  customerPortalWallets: {
    keyArgs: false,
    merge: (_existing, incoming) => incoming,
  },
  dataApiMrrsPlans: {
    keyArgs: false,
    merge: (_existing, incoming) => incoming,
  },
  dataApiRevenueStreamsCustomers: {
    keyArgs: false,
    merge: (_existing, incoming) => incoming,
  },
  dataApiRevenueStreamsPlans: {
    keyArgs: false,
    merge: (_existing, incoming) => incoming,
  },

  // Non-paginated field (no merge function needed)
  appliedtaxes: {
    keyArgs: false,
  },
  customerMetadata: {
    keyArgs: false,
  },
}

// `Event.id` is not an identity — the rationale lives on `EventKey` in
// `~/components/developers/events/eventKey`. Dropping any of the four fields re-merges events
// the API bills separately, which is the bug this policy exists to prevent.
//
// Every query returning an `Event` MUST select all four fields. A selection missing one makes
// Apollo throw (InvariantError 5, raised by the key extractor) and discard the whole write —
// it does not merely warn. Both `EventItem` and `EventDetails` cover the tuple.
export const EVENT_KEY_FIELDS = [
  'transactionId',
  'externalSubscriptionId',
  'timestampMs',
  'code',
] satisfies (keyof Event)[]

export const cache = new InMemoryCache({
  typePolicies: {
    Query: {
      fields: queryFieldPolicies,
    },
    Event: {
      keyFields: EVENT_KEY_FIELDS,
    },
    // `rateCardCode` (the id alias ContractUsageTable uses) is a catalog code, routinely shared
    // across contracts - normalizing by it would collapse unrelated rows into one cache entity.
    RateCardUsage: {
      keyFields: false,
    },
  },
})
