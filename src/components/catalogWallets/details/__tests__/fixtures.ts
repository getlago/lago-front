import {
  CatalogPlanForWalletDetailsFragment,
  ContractStatusEnum,
  ContractWalletForDetailsFragment,
  CurrencyEnum,
  PlanWalletForDetailsFragment,
  ProductTypeEnum,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'

import { WalletScopeAppliedRateCards } from '../types'

export const WALLET_ID = 'wallet-1'
export const CATALOG_PLAN_ID = 'catalog-plan-1'
export const CONTRACT_ID = 'contract-1'

export const APPLIED_RATE_CARDS: WalletScopeAppliedRateCards = [
  {
    product: {
      id: 'product-1',
      code: 'storage',
      name: 'Storage',
      invoiceDisplayName: null,
      productType: ProductTypeEnum.Metered,
      productCategory: null,
    },
    rateCard: { productFilter: null },
  },
]

export const buildPlanWallet = (
  overrides: Partial<PlanWalletForDetailsFragment> = {},
): PlanWalletForDetailsFragment => ({
  __typename: 'PlanWallet',
  id: WALLET_ID,
  name: 'Prepaid credits',
  code: 'prepaid_credits',
  priority: 3,
  currency: CurrencyEnum.Usd,
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  topUpMinAmountCents: '1000',
  topUpMaxAmountCents: '150000',
  taxes: [],
  scope: [],
  metadata: null,
  ...overrides,
})

export const buildCatalogPlan = (
  overrides: Partial<CatalogPlanForWalletDetailsFragment> = {},
): CatalogPlanForWalletDetailsFragment => ({
  __typename: 'CatalogPlan',
  id: CATALOG_PLAN_ID,
  name: 'Startup plan',
  attachedToContracts: false,
  ...overrides,
})

export const buildContractWallet = ({
  contract,
  ...overrides
}: Partial<Omit<ContractWalletForDetailsFragment, 'contract'>> & {
  contract?: Partial<ContractWalletForDetailsFragment['contract']>
} = {}): ContractWalletForDetailsFragment => ({
  __typename: 'ContractWallet',
  id: WALLET_ID,
  name: 'Prepaid credits',
  code: 'prepaid_credits',
  priority: 3,
  currency: CurrencyEnum.Usd,
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  taxes: [],
  scope: [],
  metadata: null,
  contract: {
    __typename: 'Contract',
    id: CONTRACT_ID,
    name: 'Acme contract',
    externalId: 'acme-external',
    status: ContractStatusEnum.Active,
    endedAt: null,
    terminatedAt: null,
    plan: { __typename: 'CatalogPlan', id: CATALOG_PLAN_ID, name: 'Startup plan' },
    ...contract,
  },
  ...overrides,
})
