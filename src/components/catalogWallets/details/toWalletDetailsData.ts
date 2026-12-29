import { isContractOpenForWalletCredit } from '~/components/catalogWallets/isContractOpenForWalletCredit'
import { getContractDisplayName } from '~/components/contracts/getContractDisplayName'
import {
  CatalogPlanForWalletDetailsFragment,
  ContractWalletForDetailsFragment,
  PlanWalletForDetailsFragment,
} from '~/generated/graphql'
import { isContractAlertsReadOnly } from '~/pages/contracts/details/ContractAlertsSection'

import { WalletDetailsData, WalletScopeAppliedRateCards } from './types'

type ToPlanWalletDetailsDataArgs = {
  wallet: PlanWalletForDetailsFragment | null | undefined
  catalogPlan: CatalogPlanForWalletDetailsFragment | null | undefined
  catalogPlanId: string
  appliedRateCards: WalletScopeAppliedRateCards
}

export const toPlanWalletDetailsData = ({
  wallet,
  catalogPlan,
  catalogPlanId,
  appliedRateCards,
}: ToPlanWalletDetailsDataArgs): WalletDetailsData | undefined => {
  if (!wallet || catalogPlan?.id !== catalogPlanId) return undefined

  return {
    owner: 'plan',
    parent: {
      id: catalogPlan.id,
      name: catalogPlan.name,
      isLocked: catalogPlan.attachedToContracts,
    },
    wallet,
    appliedRateCards,
  }
}

type ToContractWalletDetailsDataArgs = {
  wallet: ContractWalletForDetailsFragment | null | undefined
  contractId: string
  appliedRateCards: WalletScopeAppliedRateCards
}

export const toContractWalletDetailsData = ({
  wallet,
  contractId,
  appliedRateCards,
}: ToContractWalletDetailsDataArgs): WalletDetailsData | undefined => {
  if (wallet?.contract.id !== contractId) return undefined

  const { contract } = wallet

  return {
    owner: 'contract',
    parent: {
      id: contract.id,
      name: getContractDisplayName(contract),
      isLocked: isContractAlertsReadOnly(contract.status),
    },
    wallet,
    appliedRateCards,
    isTopUpOpen: isContractOpenForWalletCredit(contract),
  }
}
