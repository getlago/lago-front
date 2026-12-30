import { AnyFormApi, StandardSchemaV1Issue } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'
import { z } from 'zod'

import { applyExistingCodeError } from '~/core/form/existingCodeError'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import {
  AlertThreshold,
  CurrencyEnum,
  LagoApiError,
  NotifyOnEnum,
  ThresholdInput,
} from '~/generated/graphql'

export type SortableThreshold = Pick<AlertThreshold, 'recurring' | 'value'> &
  Partial<Pick<AlertThreshold, 'notifyOn'>>

const REQUIRED_ERROR = 'text_1771342994699klxu2paz7g8'
const CODE_REQUIRED_FOR_RESOLUTION_ERROR = 'text_1792439710542tbnwvrxl0g7'
const CODE_NOT_UNIQUE_FOR_RESOLUTION_ERROR = 'text_17924397105421fihqq5j6ns'

export const MAX_ALERT_THRESHOLDS = 20

export const isNumericThresholdValue = (value: string): boolean =>
  value !== '' && !Number.isNaN(Number(value))

export const alertThresholdSchema = z.object({
  code: z.string().nullish(),
  recurring: z.boolean().nullish(),
  value: z.string().refine(isNumericThresholdValue, { message: REQUIRED_ERROR }),
  notifyOn: z.array(z.enum(NotifyOnEnum)).nullish(),
})

export const setResolved = (
  notifyOn: NotifyOnEnum[] | null | undefined,
  enabled: boolean,
): NotifyOnEnum[] => {
  const values = notifyOn ?? [NotifyOnEnum.Triggered]

  if (!enabled) return values.filter((value) => value !== NotifyOnEnum.Resolved)

  return values.includes(NotifyOnEnum.Resolved) ? values : [...values, NotifyOnEnum.Resolved]
}

export const withTriggered = (notifyOn: NotifyOnEnum[] | null | undefined): NotifyOnEnum[] => {
  const values = notifyOn ?? []

  return values.includes(NotifyOnEnum.Triggered) ? values : [NotifyOnEnum.Triggered, ...values]
}

export const getThresholdFieldErrorsFromForm = (
  errors: Record<string, readonly StandardSchemaV1Issue[]> | undefined,
  field: 'code' | 'value' = 'code',
): Record<number, string> => {
  const fieldErrors: Record<number, string> = {}

  Object.entries(errors ?? {}).forEach(([path, issues]) => {
    const match = new RegExp(String.raw`^thresholds\[(\d+)\]\.${field}$`).exec(path)
    const message = issues[0]?.message

    if (match && message) fieldErrors[Number(match[1])] = message
  })

  return fieldErrors
}

export const getThresholdCodeErrors = (
  thresholds?: ThresholdInput[] | null,
): Record<number, string> => {
  const errors: Record<number, string> = {}

  if (!Array.isArray(thresholds)) return errors

  thresholds.forEach((threshold, index) => {
    if (threshold?.recurring || !threshold?.notifyOn?.includes(NotifyOnEnum.Resolved)) return

    if (!threshold.code?.trim()) {
      errors[index] = CODE_REQUIRED_FOR_RESOLUTION_ERROR

      return
    }

    thresholds.forEach((other, otherIndex) => {
      if (otherIndex === index || other?.code !== threshold.code) return

      errors[index] = CODE_NOT_UNIQUE_FOR_RESOLUTION_ERROR
      errors[otherIndex] = CODE_NOT_UNIQUE_FOR_RESOLUTION_ERROR
    })
  })

  return errors
}

/**
 * Turns the API thresholds of an alert into the shape the thresholds table
 * expects: amounts deserialized (or truncated to units), non-recurring
 * thresholds first and the recurring one — if any — last, since the table
 * relies on that ordering to map row indexes back to the array.
 */
export const sortAndFormatThresholds = <T extends SortableThreshold>(
  thresholds: T[],
  currency: CurrencyEnum,
  shouldHandleUnits: boolean,
): T[] => {
  const formattedThresholds = thresholds.map((threshold) => ({
    ...threshold,
    value: shouldHandleUnits
      ? threshold.value.split('.')[0]
      : String(deserializeAmount(threshold.value, currency)),
  }))

  const recurringThreshold = formattedThresholds.find((threshold) => threshold.recurring)
  const nonRecurringThresholds = formattedThresholds.filter((threshold) => !threshold.recurring)

  // Sort the non-recurring thresholds by value
  const sortedNonRecurringThresholds = nonRecurringThresholds.sort((a, b) => {
    if (a.value && !b.value) return -1
    if (!a.value && b.value) return 1
    return 0
  })

  // Combine the recurring threshold with the sorted non-recurring thresholds
  return [...sortedNonRecurringThresholds, ...(!!recurringThreshold ? [recurringThreshold] : [])]
}

export const refineThresholdsNotifyOn = (
  thresholds: ThresholdInput[] | null | undefined,
  ctx: z.RefinementCtx,
): void => {
  if (!Array.isArray(thresholds)) return

  thresholds.forEach((threshold, index) => {
    const notifyOn = threshold?.notifyOn

    if (Array.isArray(notifyOn) && !notifyOn.includes(NotifyOnEnum.Triggered)) {
      ctx.addIssue({ code: 'custom', path: [index, 'notifyOn'], message: REQUIRED_ERROR })
    }
  })

  Object.entries(getThresholdCodeErrors(thresholds)).forEach(([index, message]) => {
    ctx.addIssue({ code: 'custom', path: [Number(index), 'code'], message })
  })
}

/**
 * The thresholds table is form-library agnostic: it patches a single cell with
 * an untyped value. This is the one boundary where that value is turned back
 * into a typed threshold, one key at a time.
 *
 * An emptied cell arrives as `undefined`; `value` is stored as `''` instead
 * since the API type requires a string, and both are equally empty for the
 * validation, the inputs and the serialized payload.
 */
export const patchThreshold = (
  threshold: ThresholdInput,
  key: keyof ThresholdInput,
  newValue: unknown,
): ThresholdInput => {
  const asString = newValue === undefined || newValue === null ? undefined : String(newValue)

  if (key === 'code') return { ...threshold, code: asString }
  if (key === 'recurring') return { ...threshold, recurring: !!newValue }
  if (key === 'notifyOn')
    return { ...threshold, notifyOn: setResolved(threshold.notifyOn, !!newValue) }

  return { ...threshold, value: asString ?? '' }
}

/** The slice of an alert form the thresholds table adapter relies on. */
type ThresholdsFormApi = {
  setFieldValue: (
    field: 'thresholds',
    updater: ThresholdInput[] | ((current: ThresholdInput[]) => ThresholdInput[]),
  ) => void
}

type ThresholdSetters = {
  setThresholds: (newThresholds: ThresholdInput[]) => void
  setThresholdValue: (params: {
    index: number
    key: keyof ThresholdInput
    newValue: unknown
  }) => void
}

/**
 * The two callbacks the form-library-agnostic thresholds table needs, bound to
 * an alert form. The per-cell patch always rewrites the whole array: a
 * bracket-index write would turn it into a plain object if the base value were
 * ever missing.
 */
export const createThresholdSetters = (form: ThresholdsFormApi): ThresholdSetters => ({
  setThresholds: (newThresholds) => {
    form.setFieldValue('thresholds', newThresholds)
  },
  setThresholdValue: ({ index, key, newValue }) => {
    form.setFieldValue('thresholds', (currentThresholds) =>
      currentThresholds.map((threshold, i) =>
        i === index ? patchThreshold(threshold, key, newValue) : threshold,
      ),
    )
  },
})

/**
 * Marks the code field with the "value already exists" error and scrolls back
 * to it, as both alert forms do when the API rejects a duplicate code.
 */
export const setCodeAlreadyExistsError = (formApi: AnyFormApi): void => {
  applyExistingCodeError(formApi)

  document.getElementById('root')?.scrollTo({ top: 0 })
}

const THRESHOLD_ERROR_PATH = /^thresholds\[(\d+)\]\.(value|code|notifyOn)$/

export const THRESHOLD_ERROR_MESSAGES: Record<string, string> = {
  [LagoApiError.DuplicateThresholdValues]: 'text_1795792049850v4zjojr03cb',
  [LagoApiError.RecurringValueIsNegative]: 'text_1795802708078t9ythhvdvd5',
  [LagoApiError.DuplicateThresholdCodes]: 'text_17924397105421fihqq5j6ns',
  [LagoApiError.RecurringNotSupported]: 'text_1795792049850r32kntpkx3v',
}

export const setThresholdErrors = (
  formApi: AnyFormApi,
  errors: readonly GraphQLFormattedError[] | undefined,
  messages: Record<string, string> = THRESHOLD_ERROR_MESSAGES,
): boolean => {
  const details = errors?.[0]?.extensions?.details

  if (!details || typeof details !== 'object') return false

  const fields: Record<string, StandardSchemaV1Issue[]> = {}

  Object.entries(details).forEach(([key, codes]) => {
    const match = THRESHOLD_ERROR_PATH.exec(key)
    const code = Array.isArray(codes)
      ? codes.find((value): value is string => typeof value === 'string' && value in messages)
      : undefined

    if (!match || !code) return

    const field = match[2] === 'notifyOn' ? 'value' : match[2]

    fields[`thresholds[${match[1]}].${field}`] = [
      { message: messages[code], path: ['thresholds', Number(match[1]), field] },
    ]
  })

  if (!Object.keys(fields).length) return false

  formApi.setErrorMap({ onDynamic: { form: fields, fields } })

  return true
}
