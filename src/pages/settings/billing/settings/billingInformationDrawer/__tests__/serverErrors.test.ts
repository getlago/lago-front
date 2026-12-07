import { SelfServeApiError } from '~/core/selfServe/client'
import { DEFAULT_ZOD_ERROR_MESSAGE } from '~/formValidation/initializeZod'

import {
  BillingInformationFieldErrorCode,
  getBillingInformationFieldErrorKey,
  toBillingInformationFormErrors,
} from '../serverErrors'

const INVALID_EMAIL_ERROR_KEY = 'text_620bc4d4269a55014d493fc3'
const INVALID_COUNTRY_ERROR_KEY = 'text_17964058599471b6x0tel8op'
const TOO_LONG_TEXT_ERROR_KEY = 'text_1793265036704cnkqwk0atap'
const TOO_LONG_ADDRESS_LINE_ERROR_KEY = 'text_17932959847757c9xwcz2ltv'

const apiError = (code: string, errorDetails: unknown): SelfServeApiError =>
  new SelfServeApiError({ serviceName: 'billing-accounts', status: 422, code, errorDetails })

describe('getBillingInformationFieldErrorKey', () => {
  describe('GIVEN a code billing-accounts documents', () => {
    it.each([
      ['email', BillingInformationFieldErrorCode.invalidEmailFormat, INVALID_EMAIL_ERROR_KEY],
      ['country', BillingInformationFieldErrorCode.notAValidCountryCode, INVALID_COUNTRY_ERROR_KEY],
    ] as const)('THEN should map %s %s to its message', (field, code, key) => {
      expect(getBillingInformationFieldErrorKey(field, code)).toBe(key)
    })
  })

  describe('GIVEN a value that is too long', () => {
    it.each([
      ['addressLine1', TOO_LONG_ADDRESS_LINE_ERROR_KEY],
      ['addressLine2', TOO_LONG_ADDRESS_LINE_ERROR_KEY],
      ['name', TOO_LONG_TEXT_ERROR_KEY],
      ['legalName', TOO_LONG_TEXT_ERROR_KEY],
      ['taxIdentificationNumber', TOO_LONG_TEXT_ERROR_KEY],
      ['zipcode', TOO_LONG_TEXT_ERROR_KEY],
      ['city', TOO_LONG_TEXT_ERROR_KEY],
      ['state', TOO_LONG_TEXT_ERROR_KEY],
      ['email', TOO_LONG_TEXT_ERROR_KEY],
    ] as const)('THEN should give %s the limit of its customer field', (field, key) => {
      expect(
        getBillingInformationFieldErrorKey(field, BillingInformationFieldErrorCode.valueIsTooLong),
      ).toBe(key)
    })
  })

  describe('GIVEN a code the page does not know', () => {
    it('THEN should fall back to the generic invalid-value message', () => {
      expect(getBillingInformationFieldErrorKey('state', 'not_in_the_list')).toBe(
        DEFAULT_ZOD_ERROR_MESSAGE,
      )
    })
  })
})

describe('toBillingInformationFormErrors', () => {
  describe('GIVEN refused fields', () => {
    it('THEN should give each field its first code as a form error on its own path', () => {
      expect(
        toBillingInformationFormErrors(
          apiError('validation_errors', {
            email: ['invalid_email_format', 'value_is_too_long'],
            address_line2: ['value_is_too_long'],
          }),
        ),
      ).toEqual({
        email: { message: INVALID_EMAIL_ERROR_KEY, path: ['email'] },
        addressLine2: { message: TOO_LONG_ADDRESS_LINE_ERROR_KEY, path: ['addressLine2'] },
      })
    })
  })

  describe('GIVEN no refused field of the drawer', () => {
    it.each([
      ['a failure that is not a validation error', apiError('third_party_error', null)],
      ['a validation error without field', apiError('validation_errors', {})],
      ['a field without code', apiError('validation_errors', { city: [] })],
    ])('THEN should answer null for %s', (_, error) => {
      expect(toBillingInformationFormErrors(error)).toBeNull()
    })
  })
})
