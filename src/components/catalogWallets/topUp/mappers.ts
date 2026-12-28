import { WALLET_PRIORITY_MAX } from '~/components/wallets/tanstackForm/walletFormSchema'
import { serializeAmount } from '~/core/serializers/serializeAmount'
import { CurrencyEnum, TopUpContractWalletInput } from '~/generated/graphql'

import { TopUpFormValues } from './validationSchema'

const toPurchaseAmountCents = (
  amount: string | number | undefined,
  currency: CurrencyEnum,
): number => {
  if (amount === undefined || amount === '') return 0

  return serializeAmount(amount, currency)
}

export const mapFromTopUpFormToInput = (
  values: TopUpFormValues,
  {
    walletId,
    currency,
    generatedExternalId,
  }: { walletId: string; currency: CurrencyEnum; generatedExternalId: string },
): TopUpContractWalletInput => {
  const purchaseAmountCents = toPurchaseAmountCents(values.purchaseAmount, currency)
  const metadata = values.metadata.map(({ key, value }) => ({ key, value }))

  return {
    contractWalletId: walletId,
    externalId: values.externalId.trim() || generatedExternalId,
    creditAmount: String(values.creditAmount).replace(/\.$/, ''),
    purchaseAmountCents,
    priority: values.priority === '' ? WALLET_PRIORITY_MAX : Number(values.priority),
    ...(values.ignoreTopUpLimits ? { ignoreTopUpLimits: true } : {}),
    ...(purchaseAmountCents > 0 && values.invoiceRequiresSuccessfulPayment
      ? { invoiceRequiresSuccessfulPayment: true }
      : {}),
    ...(metadata.length ? { metadata } : {}),
  }
}
