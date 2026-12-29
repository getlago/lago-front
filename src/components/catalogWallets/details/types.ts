import { deriveWalletScopeOptions } from '~/components/catalogWallets/walletScope'
import { ContractWalletForDetailsFragment, PlanWalletForDetailsFragment } from '~/generated/graphql'

export type WalletOwner = 'plan' | 'contract'

type WalletParent = {
  id: string
  name: string
  isLocked: boolean
}

export type WalletScopeAppliedRateCards = Parameters<typeof deriveWalletScopeOptions>[0]

export type WalletDetailsData =
  | {
      owner: 'plan'
      parent: WalletParent
      wallet: PlanWalletForDetailsFragment
      appliedRateCards: WalletScopeAppliedRateCards
    }
  | {
      owner: 'contract'
      parent: WalletParent
      wallet: ContractWalletForDetailsFragment
      appliedRateCards: WalletScopeAppliedRateCards
      isTopUpOpen: boolean
    }
