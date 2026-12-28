import { mapWalletScopeFromApi, mapWalletScopeToApi } from '~/components/catalogWallets/walletScope'
import { WALLET_PRIORITY_MAX } from '~/components/wallets/tanstackForm/walletFormSchema'
import { deserializeAmount, serializeAmount } from '~/core/serializers/serializeAmount'
import {
  ContractWalletForWalletDrawerFragment,
  CreateContractWalletInput,
  CreatePlanWalletInput,
  CurrencyEnum,
  PlanWalletForWalletDrawerFragment,
  UpdateContractWalletInput,
  UpdatePlanWalletInput,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'

import { WalletFormValues } from './validationSchema'

const toFormAmount = (cents: number | string | null | undefined, currency: CurrencyEnum): string =>
  cents === null || cents === undefined ? '' : String(deserializeAmount(cents, currency))

const toCents = (
  amount: string | number | undefined,
  currency: CurrencyEnum,
  hasTopUpLimits: boolean,
): number | null => {
  if (!hasTopUpLimits || amount === undefined || amount === '') return null

  return serializeAmount(amount, currency)
}

const toPriority = (priority: string): number =>
  priority === '' ? WALLET_PRIORITY_MAX : Number(priority)

const getTaxCodes = ({ taxApplication, taxes }: WalletFormValues): string[] =>
  taxApplication === WalletTaxApplicationEnum.TaxOnPurchase ? taxes.map(({ code }) => code) : []

export const mapFromApiToForm = (
  wallet: PlanWalletForWalletDrawerFragment | ContractWalletForWalletDrawerFragment,
  currency: CurrencyEnum,
): WalletFormValues => {
  const topUpMinAmount = toFormAmount(wallet.topUpMinAmountCents, currency)
  const topUpMaxAmount = toFormAmount(wallet.topUpMaxAmountCents, currency)

  return {
    name: wallet.name ?? '',
    code: wallet.code,
    priority: String(wallet.priority),
    hasTopUpLimits: topUpMinAmount !== '' || topUpMaxAmount !== '',
    topUpMinAmount,
    topUpMaxAmount,
    taxApplication: wallet.taxApplication,
    taxes: wallet.taxes,
    scope: mapWalletScopeFromApi(wallet.scope),
  }
}

type CreateWalletFields = Omit<CreatePlanWalletInput, 'planId'>

const mapFromFormToCreateFields = (
  values: WalletFormValues,
  currency: CurrencyEnum,
): CreateWalletFields => {
  const taxCodes = getTaxCodes(values)
  const topUpMinAmountCents = toCents(values.topUpMinAmount, currency, values.hasTopUpLimits)
  const topUpMaxAmountCents = toCents(values.topUpMaxAmount, currency, values.hasTopUpLimits)

  return {
    currency,
    code: values.code.trim(),
    name: values.name.trim() || null,
    priority: toPriority(values.priority),
    taxApplication: values.taxApplication,
    ...(taxCodes.length ? { taxCodes } : {}),
    ...(topUpMinAmountCents === null ? {} : { topUpMinAmountCents }),
    ...(topUpMaxAmountCents === null ? {} : { topUpMaxAmountCents }),
    ...(values.scope.length ? { scope: mapWalletScopeToApi(values.scope) } : {}),
  }
}

export const mapFromFormToCreateInput = (
  values: WalletFormValues,
  { planId, currency }: { planId: string; currency: CurrencyEnum },
): CreatePlanWalletInput => ({ planId, ...mapFromFormToCreateFields(values, currency) })

export const mapFromFormToCreateContractInput = (
  values: WalletFormValues,
  { contractId, currency }: { contractId: string; currency: CurrencyEnum },
): CreateContractWalletInput => ({ contractId, ...mapFromFormToCreateFields(values, currency) })

export const mapFromFormToUpdateInput = (
  values: WalletFormValues,
  { id, currency, isCodeLocked }: { id: string; currency: CurrencyEnum; isCodeLocked: boolean },
): UpdatePlanWalletInput => ({
  id,
  ...(isCodeLocked ? {} : { code: values.code.trim() }),
  name: values.name.trim() || null,
  priority: toPriority(values.priority),
  taxApplication: values.taxApplication,
  taxCodes: getTaxCodes(values),
  topUpMinAmountCents: toCents(values.topUpMinAmount, currency, values.hasTopUpLimits),
  topUpMaxAmountCents: toCents(values.topUpMaxAmount, currency, values.hasTopUpLimits),
  scope: mapWalletScopeToApi(values.scope),
})

export const mapFromFormToUpdateContractInput = (
  values: WalletFormValues,
  { id, currency }: { id: string; currency: CurrencyEnum },
): UpdateContractWalletInput => ({
  id,
  name: values.name.trim() || null,
  priority: toPriority(values.priority),
  taxCodes: getTaxCodes(values),
  topUpMinAmountCents: toCents(values.topUpMinAmount, currency, values.hasTopUpLimits),
  topUpMaxAmountCents: toCents(values.topUpMaxAmount, currency, values.hasTopUpLimits),
  scope: mapWalletScopeToApi(values.scope),
})
