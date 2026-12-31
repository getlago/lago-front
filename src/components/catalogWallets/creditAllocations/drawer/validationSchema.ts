import { z } from 'zod'

import {
  isPriorityValid,
  PRIORITY_RANGE_ERROR,
  walletCodeSchema,
} from '~/components/catalogWallets/drawer/validationSchema'
import { CREDIT_AMOUNT_POSITIVE_ERROR } from '~/components/catalogWallets/topUp/validationSchema'
import { WalletCreditAllocationTriggerEnum } from '~/generated/graphql'

const MANDATORY_ERROR = 'text_624ea7c29103fd010732ab7d'

export const BILLING_CYCLES_POSITIVE_ERROR = 'text_1795802708078t9ythhvdvd5'

type FormAmount = string | number | undefined

export type CreditAllocationFormValues = {
  code: string
  priority: string
  trigger: WalletCreditAllocationTriggerEnum
  billingCycles: string
  productCode?: string
  productFilterCode?: string
  isFilterAdded: boolean
  thresholdCredits?: string | number
  purchaseAmount?: string | number
  creditAmount?: string | number
  invoiceRequiresSuccessfulPayment: boolean
}

export const CREDIT_ALLOCATION_FORM_DEFAULTS: CreditAllocationFormValues = {
  code: '',
  priority: '',
  trigger: WalletCreditAllocationTriggerEnum.BillingCycle,
  billingCycles: '',
  productCode: '',
  productFilterCode: '',
  isFilterAdded: false,
  thresholdCredits: '',
  purchaseAmount: '',
  creditAmount: '',
  invoiceRequiresSuccessfulPayment: false,
}

const isAmountMissing = (amount: FormAmount): boolean => amount === undefined || amount === ''

const amountSchema = z.union([z.string(), z.number()]).optional()

export const creditAllocationFormSchema: z.ZodType<
  CreditAllocationFormValues,
  CreditAllocationFormValues
> = z
  .object({
    code: walletCodeSchema,
    priority: z.string().refine(isPriorityValid, { message: PRIORITY_RANGE_ERROR }),
    trigger: z.enum(WalletCreditAllocationTriggerEnum),
    billingCycles: z
      .string()
      .refine((billingCycles) => billingCycles === '' || Number(billingCycles) > 0, {
        message: BILLING_CYCLES_POSITIVE_ERROR,
      }),
    productCode: z.string().optional(),
    productFilterCode: z.string().optional(),
    isFilterAdded: z.boolean(),
    thresholdCredits: amountSchema,
    purchaseAmount: amountSchema,
    creditAmount: amountSchema
      .refine((amount) => !isAmountMissing(amount), { message: MANDATORY_ERROR })
      .refine((amount) => isAmountMissing(amount) || Number(amount) > 0, {
        message: CREDIT_AMOUNT_POSITIVE_ERROR,
      }),
    invoiceRequiresSuccessfulPayment: z.boolean(),
  })
  .superRefine((values, ctx) => {
    const { trigger, productCode, productFilterCode, isFilterAdded } = values

    const requireField = (path: keyof CreditAllocationFormValues, isMissing: boolean): void => {
      if (isMissing) ctx.addIssue({ code: 'custom', path: [path], message: MANDATORY_ERROR })
    }

    if (trigger === WalletCreditAllocationTriggerEnum.BillingCycle) {
      requireField('productCode', !productCode)
      requireField('productFilterCode', !!productCode && isFilterAdded && !productFilterCode)
      return
    }

    requireField('thresholdCredits', isAmountMissing(values.thresholdCredits))
    requireField('purchaseAmount', isAmountMissing(values.purchaseAmount))
  })
