import { z } from 'zod'

import { isThresholdValueValid } from '~/components/alerts/Thresholds'
import {
  alertThresholdSchema,
  isNumericThresholdValue,
  refineThresholdsNotifyOn,
} from '~/components/alerts/utils'
import { walletCodeSchema } from '~/components/catalogWallets/drawer/validationSchema'
import { NotifyOnEnum, ThresholdInput, WalletAlertTypeEnum } from '~/generated/graphql'

const MANDATORY_ERROR = 'text_624ea7c29103fd010732ab7d'
const REQUIRED_ERROR = 'text_1771342994699klxu2paz7g8'

export const POSITIVE_VALUE_ERROR = 'text_1795802708078t9ythhvdvd5'
export const BALANCE_BELOW_ZERO_ERROR = 'text_1798639779909vesp33hdrif'
export const RECURRING_ABOVE_LOWEST_ERROR = 'text_17986397799090tpbgrowo0y'

export type WalletAlertFormValues = {
  name: string
  code: string
  alertType?: WalletAlertTypeEnum | ''
  thresholds: ThresholdInput[]
}

export const EMPTY_WALLET_ALERT_THRESHOLD: ThresholdInput = {
  code: '',
  recurring: false,
  value: '',
  notifyOn: [NotifyOnEnum.Triggered],
}

export const WALLET_ALERT_FORM_DEFAULTS: WalletAlertFormValues = {
  name: '',
  code: '',
  alertType: '',
  thresholds: [EMPTY_WALLET_ALERT_THRESHOLD],
}

const getOneTimeValueError = (
  value: string,
  index: number,
  { alertType, thresholds }: WalletAlertFormValues,
): string | undefined => {
  if (alertType === WalletAlertTypeEnum.Balance && Number(value) < 0) {
    return BALANCE_BELOW_ZERO_ERROR
  }

  return isThresholdValueValid(index, value, thresholds, true) ? REQUIRED_ERROR : undefined
}

const getRecurringValueError = (
  value: string,
  { alertType, thresholds }: WalletAlertFormValues,
): string | undefined => {
  if (Number(value) <= 0) return POSITIVE_VALUE_ERROR
  if (alertType !== WalletAlertTypeEnum.Balance) return undefined

  const oneTimeValues = thresholds
    .filter((threshold) => !threshold.recurring && isNumericThresholdValue(threshold.value))
    .map((threshold) => Number(threshold.value))

  return Number(value) > Math.min(...oneTimeValues) ? RECURRING_ABOVE_LOWEST_ERROR : undefined
}

export const walletAlertFormSchema: z.ZodType<WalletAlertFormValues, WalletAlertFormValues> = z
  .object({
    name: z.string(),
    code: walletCodeSchema,
    alertType: z
      .union([z.enum(WalletAlertTypeEnum), z.literal('')])
      .optional()
      .refine((value) => !!value, { message: MANDATORY_ERROR }),
    thresholds: z.array(alertThresholdSchema).superRefine(refineThresholdsNotifyOn),
  })
  .superRefine((values, ctx) => {
    values.thresholds.forEach(({ recurring, value }, index) => {
      if (!isNumericThresholdValue(value)) return

      const message = recurring
        ? getRecurringValueError(value, values)
        : getOneTimeValueError(value, index, values)

      if (!message) return

      ctx.addIssue({ code: 'custom', path: ['thresholds', index, 'value'], message })
    })
  })
