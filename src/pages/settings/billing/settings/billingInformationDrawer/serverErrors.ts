import { z } from 'zod'

import {
  CUSTOMER_TEXT_MAX_LENGTH,
  getCustomerConstrainedField,
  getCustomerTooLongErrorKey,
} from '~/components/customers/fieldConstraints'
import { SelfServeApiError } from '~/core/selfServe/client'
import { DEFAULT_ZOD_ERROR_MESSAGE } from '~/formValidation/initializeZod'

import { BillingInformationFormValues } from './validationSchema'

import { BillingAccountsErrorCode } from '../../common/billingApi'
import { BillingInformation } from '../../common/types'

export const BillingInformationFieldErrorCode = {
  invalidEmailFormat: 'invalid_email_format',
  notAValidCountryCode: 'not_a_valid_country_code',
  valueIsTooLong: 'value_is_too_long',
} as const

const INVALID_EMAIL_ERROR_KEY = 'text_620bc4d4269a55014d493fc3'
const INVALID_COUNTRY_ERROR_KEY = 'text_17964058599471b6x0tel8op'

type FormField = keyof BillingInformationFormValues

const FORM_FIELDS: Record<keyof BillingInformation, FormField> = {
  name: 'name',
  legal_name: 'legalName',
  tax_identification_number: 'taxIdentificationNumber',
  email: 'email',
  address_line1: 'addressLine1',
  address_line2: 'addressLine2',
  zipcode: 'zipcode',
  city: 'city',
  state: 'state',
  country: 'country',
}

// `SelfServeApiError` keeps `error_details` as it came: read it as codes per field.
const errorDetailsSchema = z.record(z.string(), z.array(z.string()))

type FormFieldError = { message: string; path: string[] }

export const getBillingInformationFieldErrorKey = (field: FormField, code: string): string => {
  if (code === BillingInformationFieldErrorCode.invalidEmailFormat) return INVALID_EMAIL_ERROR_KEY
  if (code === BillingInformationFieldErrorCode.notAValidCountryCode) {
    return INVALID_COUNTRY_ERROR_KEY
  }
  if (code === BillingInformationFieldErrorCode.valueIsTooLong) {
    return getCustomerTooLongErrorKey(
      getCustomerConstrainedField(field)?.maxLength ?? CUSTOMER_TEXT_MAX_LENGTH,
    )
  }

  return DEFAULT_ZOD_ERROR_MESSAGE
}

export const toBillingInformationFormErrors = (
  error: unknown,
): Record<string, FormFieldError> | null => {
  if (
    !(error instanceof SelfServeApiError) ||
    error.code !== BillingAccountsErrorCode.validationErrors
  ) {
    return null
  }

  const details = errorDetailsSchema.safeParse(error.errorDetails)

  if (!details.success) return null

  const formErrors = Object.entries(FORM_FIELDS).flatMap(
    ([wireKey, field]): [string, FormFieldError][] => {
      const code = details.data[wireKey]?.[0]

      if (!code) return []

      return [[field, { message: getBillingInformationFieldErrorKey(field, code), path: [field] }]]
    },
  )

  if (!formErrors.length) return null

  return Object.fromEntries(formErrors)
}
