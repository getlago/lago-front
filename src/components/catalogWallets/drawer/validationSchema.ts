import { z } from 'zod'

import { walletScopeSchema } from '~/components/catalogWallets/walletScope'
import { ScopeEntryFormValues } from '~/components/scope/scopeEntry'
import {
  WALLET_PRIORITY_MAX,
  WALLET_PRIORITY_MIN,
} from '~/components/wallets/tanstackForm/walletFormSchema'
import { TaxForTaxesSelectorSectionFragment, WalletTaxApplicationEnum } from '~/generated/graphql'

const MANDATORY_ERROR = 'text_624ea7c29103fd010732ab7d'

export const CODE_FORMAT_ERROR = 'text_1797929926974p28a5cvhu8t'
export const PRIORITY_RANGE_ERROR = 'text_1784022064201xi14v3sglp1'

export const TOP_UP_MIN_ABOVE_MAX_ERROR = 'text_1797929926973si965ulxlw8'

// Mirrors `CatalogCodeFormat::CODE_FORMAT` (lago-api): an all-dot code is refused.
const CODE_FORMAT = /^(?!\.+$)[a-zA-Z0-9_\-.]+$/

export const walletCodeSchema = z
  .string()
  .trim()
  .min(1, { message: MANDATORY_ERROR })
  .refine((code) => code === '' || CODE_FORMAT.test(code), { message: CODE_FORMAT_ERROR })

export type WalletFormValues = {
  name: string
  code: string
  priority: string
  hasTopUpLimits: boolean
  topUpMinAmount?: string | number
  topUpMaxAmount?: string | number
  taxApplication: WalletTaxApplicationEnum
  taxes: TaxForTaxesSelectorSectionFragment[]
  scope: ScopeEntryFormValues[]
}

export type ScopeRowErrors = { scope: ScopeEntryFormValues[]; rows: number[] }

export const WALLET_FORM_DEFAULTS: WalletFormValues = {
  name: '',
  code: '',
  priority: '',
  hasTopUpLimits: false,
  topUpMinAmount: '',
  topUpMaxAmount: '',
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  taxes: [],
  scope: [],
}

const toOptionalNumber = (value: string | number | undefined): number | null => {
  if (value === undefined || value === '') return null

  const number = Number(value)

  return Number.isNaN(number) ? null : number
}

export const isPriorityValid = (priority: string): boolean => {
  if (priority === '') return true

  const value = Number(priority)

  return Number.isInteger(value) && value >= WALLET_PRIORITY_MIN && value <= WALLET_PRIORITY_MAX
}

const amountSchema = z.union([z.string(), z.number()]).optional()

export const walletFormSchema: z.ZodType<WalletFormValues, WalletFormValues> = z
  .object({
    name: z.string(),
    code: walletCodeSchema,
    priority: z.string().refine(isPriorityValid, { message: PRIORITY_RANGE_ERROR }),
    hasTopUpLimits: z.boolean(),
    topUpMinAmount: amountSchema,
    topUpMaxAmount: amountSchema,
    taxApplication: z.enum(WalletTaxApplicationEnum),
    taxes: z.array(
      z.object({
        __typename: z.literal('Tax').optional(),
        id: z.string(),
        code: z.string(),
        name: z.string(),
        rate: z.number(),
      }),
    ),
    scope: walletScopeSchema,
  })
  .superRefine(({ hasTopUpLimits, topUpMinAmount, topUpMaxAmount }, ctx) => {
    if (!hasTopUpLimits) return

    const min = toOptionalNumber(topUpMinAmount)
    const max = toOptionalNumber(topUpMaxAmount)

    if (min === null || max === null || min <= max) return

    ctx.addIssue({ code: 'custom', path: ['topUpMinAmount'], message: TOP_UP_MIN_ABOVE_MAX_ERROR })
    ctx.addIssue({ code: 'custom', path: ['topUpMaxAmount'], message: TOP_UP_MIN_ABOVE_MAX_ERROR })
  })
