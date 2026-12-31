import {
  CreditAllocationForDetailsFragment,
  CurrencyEnum,
  PlanRateCardForCreditAllocationDrawerFragment,
  ProductTypeEnum,
  RateCardRateBillingIntervalUnitEnum,
  WalletCreditAllocationTriggerEnum,
} from '~/generated/graphql'

import { CreditAllocationWallet } from '../types'

export const PLAN_WALLET: CreditAllocationWallet = {
  owner: 'plan',
  parentId: 'plan-1',
  walletId: 'wallet-1',
  currency: CurrencyEnum.Usd,
  isCodeLocked: false,
}

export const CONTRACT_WALLET: CreditAllocationWallet = {
  owner: 'contract',
  parentId: 'contract-1',
  walletId: 'wallet-1',
  currency: CurrencyEnum.Usd,
}

export const buildBillingCycleAllocation = (
  overrides: Partial<CreditAllocationForDetailsFragment> = {},
): CreditAllocationForDetailsFragment => ({
  __typename: 'WalletCreditAllocation',
  id: 'allocation-1',
  walletId: 'wallet-1',
  code: 'monthly_grant',
  priority: 10,
  trigger: WalletCreditAllocationTriggerEnum.BillingCycle,
  currency: CurrencyEnum.Usd,
  creditAmount: '100.0',
  billingCycles: 3,
  grantedBillingCycles: 1,
  productCode: 'storage',
  productFilterCode: null,
  thresholdCredits: null,
  purchaseAmountCents: null,
  invoiceRequiresSuccessfulPayment: null,
  ...overrides,
})

export const buildOngoingBalanceAllocation = (
  overrides: Partial<CreditAllocationForDetailsFragment> = {},
): CreditAllocationForDetailsFragment =>
  buildBillingCycleAllocation({
    id: 'allocation-2',
    code: 'low_balance',
    trigger: WalletCreditAllocationTriggerEnum.OngoingBalance,
    billingCycles: null,
    grantedBillingCycles: null,
    productCode: null,
    thresholdCredits: '5.5',
    purchaseAmountCents: '8000',
    invoiceRequiresSuccessfulPayment: true,
    ...overrides,
  })

export const STORAGE_FILTER = {
  id: 'filter-1',
  name: 'Europe',
  code: 'europe',
  invoiceDisplayName: null,
}

export const buildRateCard = ({
  id = 'card-1',
  createdAt = '2026-01-01T00:00:00Z',
  productFilter = null,
  ratePhases = [{ id: 'phase-1', rateOverride: null }],
  activeRate = {
    id: 'rate-1',
    billingIntervalCount: 1,
    billingIntervalUnit: RateCardRateBillingIntervalUnitEnum.Month,
  },
}: Partial<
  Pick<PlanRateCardForCreditAllocationDrawerFragment, 'id' | 'createdAt' | 'ratePhases'> &
    PlanRateCardForCreditAllocationDrawerFragment['rateCard']
> = {}): PlanRateCardForCreditAllocationDrawerFragment => ({
  id,
  createdAt,
  product: {
    id: 'product-1',
    name: 'Storage',
    code: 'storage',
    invoiceDisplayName: null,
    productType: ProductTypeEnum.Metered,
    productCategory: null,
  },
  rateCard: { id: `rate-card-${id}`, productFilter, activeRate },
  ratePhases,
})
