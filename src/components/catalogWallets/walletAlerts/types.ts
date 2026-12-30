import { WalletOwner } from '~/components/catalogWallets/details/types'
import { CurrencyEnum } from '~/generated/graphql'

export type WalletAlertWallet = {
  owner: WalletOwner
  parentId: string
  walletId: string
  currency: CurrencyEnum
}
