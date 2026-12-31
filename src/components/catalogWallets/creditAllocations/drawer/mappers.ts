import { WALLET_PRIORITY_MAX } from '~/components/wallets/tanstackForm/walletFormSchema'
import { deserializeAmount, serializeAmount } from '~/core/serializers/serializeAmount'
import {
  CreatePlanWalletCreditAllocationInput,
  CreditAllocationForDrawerFragment,
  CurrencyEnum,
  UpdatePlanWalletCreditAllocationInput,
  WalletCreditAllocationTriggerEnum,
} from '~/generated/graphql'

import { CREDIT_ALLOCATION_FORM_DEFAULTS, CreditAllocationFormValues } from './validationSchema'

type CreateFields = Omit<CreatePlanWalletCreditAllocationInput, 'planWalletId'>
type UpdateFields = Omit<UpdatePlanWalletCreditAllocationInput, 'id'>

const toDecimalString = (amount: string | number | undefined): string =>
  String(amount ?? '').replace(/\.$/, '')

const toPriority = (priority: string): number =>
  priority === '' ? WALLET_PRIORITY_MAX : Number(priority)

const mapOngoingBalanceFields = (
  values: CreditAllocationFormValues,
  currency: CurrencyEnum,
): Pick<
  CreateFields,
  'thresholdCredits' | 'purchaseAmountCents' | 'invoiceRequiresSuccessfulPayment'
> => {
  const purchaseAmountCents = serializeAmount(values.purchaseAmount ?? '', currency)

  return {
    thresholdCredits: toDecimalString(values.thresholdCredits),
    purchaseAmountCents,
    invoiceRequiresSuccessfulPayment:
      purchaseAmountCents > 0 && values.invoiceRequiresSuccessfulPayment,
  }
}

const toBillingCycles = (billingCycles: string): number | null =>
  billingCycles === '' ? null : Number(billingCycles)

export const mapFromApiToForm = (
  allocation: CreditAllocationForDrawerFragment,
  currency: CurrencyEnum,
): CreditAllocationFormValues => {
  const base = {
    ...CREDIT_ALLOCATION_FORM_DEFAULTS,
    code: allocation.code,
    priority: String(allocation.priority),
    trigger: allocation.trigger,
    creditAmount: String(Number(allocation.creditAmount)),
  }

  if (allocation.trigger === WalletCreditAllocationTriggerEnum.BillingCycle) {
    return {
      ...base,
      billingCycles: allocation.billingCycles?.toString() ?? '',
      productCode: allocation.productCode ?? '',
      productFilterCode: allocation.productFilterCode ?? '',
      isFilterAdded: !!allocation.productFilterCode,
    }
  }

  return {
    ...base,
    thresholdCredits: String(Number(allocation.thresholdCredits)),
    purchaseAmount: String(deserializeAmount(allocation.purchaseAmountCents, currency)),
    invoiceRequiresSuccessfulPayment: !!allocation.invoiceRequiresSuccessfulPayment,
  }
}

export const mapFromFormToCreateFields = (
  values: CreditAllocationFormValues,
  currency: CurrencyEnum,
): CreateFields => {
  const base = {
    code: values.code.trim(),
    priority: toPriority(values.priority),
    trigger: values.trigger,
    creditAmount: toDecimalString(values.creditAmount),
  }

  if (values.trigger === WalletCreditAllocationTriggerEnum.OngoingBalance) {
    return { ...base, ...mapOngoingBalanceFields(values, currency) }
  }

  const billingCycles = toBillingCycles(values.billingCycles)

  return {
    ...base,
    productCode: values.productCode,
    ...(values.productFilterCode ? { productFilterCode: values.productFilterCode } : {}),
    ...(billingCycles === null ? {} : { billingCycles }),
  }
}

export const mapFromFormToUpdateFields = (
  values: CreditAllocationFormValues,
  { currency, isCodeLocked }: { currency: CurrencyEnum; isCodeLocked: boolean },
): UpdateFields => ({
  ...(isCodeLocked ? {} : { code: values.code.trim() }),
  priority: toPriority(values.priority),
  creditAmount: toDecimalString(values.creditAmount),
  ...(values.trigger === WalletCreditAllocationTriggerEnum.OngoingBalance
    ? mapOngoingBalanceFields(values, currency)
    : { billingCycles: toBillingCycles(values.billingCycles) }),
})
