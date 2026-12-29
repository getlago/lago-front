import { z } from 'zod'

import {
  isPriorityValid,
  PRIORITY_RANGE_ERROR,
} from '~/components/catalogWallets/drawer/validationSchema'
import {
  ITEM_METADATA_KEY_MAX_LENGTH,
  ITEM_METADATA_VALUE_MAX_LENGTH,
} from '~/components/metadata/constants'
import { zodMetadataSchema } from '~/formValidation/metadataSchema'

const MANDATORY_ERROR = 'text_624ea7c29103fd010732ab7d'

export const CREDIT_AMOUNT_POSITIVE_ERROR = 'text_632d68358f1fedc68eed3e91'
export const EXTERNAL_ID_TOO_LONG_ERROR = 'text_1793265036704cnkqwk0atap'

const EXTERNAL_ID_MAX_LENGTH = 255

export type TopUpFormValues = {
  externalId: string
  purchaseAmount?: string | number
  creditAmount?: string | number
  priority: string
  invoiceRequiresSuccessfulPayment: boolean
  ignoreTopUpLimits: boolean
  metadata: Array<{ key: string; value: string }>
}

export const TOP_UP_FORM_DEFAULTS: TopUpFormValues = {
  externalId: '',
  purchaseAmount: '',
  creditAmount: '',
  priority: '',
  invoiceRequiresSuccessfulPayment: false,
  ignoreTopUpLimits: false,
  metadata: [],
}

const amountSchema = z.union([z.string(), z.number()]).optional()

export const topUpFormSchema: z.ZodType<TopUpFormValues, TopUpFormValues> = z.object({
  externalId: z
    .string()
    .refine((externalId) => externalId.trim().length <= EXTERNAL_ID_MAX_LENGTH, {
      message: EXTERNAL_ID_TOO_LONG_ERROR,
    }),
  purchaseAmount: amountSchema,
  creditAmount: amountSchema
    .refine((amount) => amount !== undefined && amount !== '', { message: MANDATORY_ERROR })
    .refine((amount) => amount === undefined || amount === '' || Number(amount) > 0, {
      message: CREDIT_AMOUNT_POSITIVE_ERROR,
    }),
  priority: z.string().refine(isPriorityValid, { message: PRIORITY_RANGE_ERROR }),
  invoiceRequiresSuccessfulPayment: z.boolean(),
  ignoreTopUpLimits: z.boolean(),
  metadata: zodMetadataSchema(ITEM_METADATA_VALUE_MAX_LENGTH, ITEM_METADATA_KEY_MAX_LENGTH),
})
