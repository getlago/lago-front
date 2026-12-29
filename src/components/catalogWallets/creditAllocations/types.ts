import { CurrencyEnum } from '~/generated/graphql'

type CreditAllocationWalletBase = {
  parentId: string
  walletId: string
  currency: CurrencyEnum
}

export type CreditAllocationWallet =
  | (CreditAllocationWalletBase & { owner: 'plan'; isCodeLocked: boolean })
  | (CreditAllocationWalletBase & { owner: 'contract' })
