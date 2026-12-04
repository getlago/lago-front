import {
  CUSTOMER_TEXT_MAX_LENGTH,
  getCustomerConstrainedField,
  getCustomerTooLongErrorKey,
} from '~/components/customers/fieldConstraints'
import { DEFAULT_ZOD_ERROR_MESSAGE } from '~/formValidation/initializeZod'

import { BillingInformation, BillingInformationFieldErrors } from '../../common/types'

export const BillingInformationFieldErrorCode = {
  invalidEmailFormat: 'invalid_email_format',
  notAValidCountryCode: 'not_a_valid_country_code',
  valueIsTooLong: 'value_is_too_long',
} as const

const INVALID_EMAIL_ERROR_KEY = 'text_620bc4d4269a55014d493fc3'
const INVALID_COUNTRY_ERROR_KEY = 'text_17964058599471b6x0tel8op'

const BILLING_INFORMATION_FIELDS: ReadonlyArray<keyof BillingInformation> = [
  'name',
  'legalName',
  'taxIdentificationNumber',
  'email',
  'addressLine1',
  'addressLine2',
  'zipcode',
  'city',
  'state',
  'country',
]

type FormFieldError = { message: string; path: string[] }

export const getBillingInformationFieldErrorKey = (
  field: keyof BillingInformation,
  code: string,
): string => {
  if (code === BillingInformationFieldErrorCode.invalidEmailFormat) return INVALID_EMAIL_ERROR_KEY
  if (code === BillingInformationFieldErrorCode.notAValidCountryCode) {
    return INVALID_COUNTRY_ERROR_KEY
  }
  // The billing information is a customer of the billing organization, so the customer limits apply.
  if (code === BillingInformationFieldErrorCode.valueIsTooLong) {
    return getCustomerTooLongErrorKey(
      getCustomerConstrainedField(field)?.maxLength ?? CUSTOMER_TEXT_MAX_LENGTH,
    )
  }

  return DEFAULT_ZOD_ERROR_MESSAGE
}

export const toBillingInformationFormErrors = (
  fieldErrors: BillingInformationFieldErrors | null,
): Record<string, FormFieldError> | null => {
  if (!fieldErrors) return null

  const formErrors = BILLING_INFORMATION_FIELDS.flatMap((field): [string, FormFieldError][] => {
    const code = fieldErrors[field]?.[0]

    if (!code) return []

    return [[field, { message: getBillingInformationFieldErrorKey(field, code), path: [field] }]]
  })

  if (!formErrors.length) return null

  return Object.fromEntries(formErrors)
}
