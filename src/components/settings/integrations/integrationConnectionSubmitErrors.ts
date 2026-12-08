import { GraphQLFormattedError } from 'graphql'

import { getDetailError, PspErrorCode } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'

export const INTEGRATION_CONNECTION_REQUIRED_ERROR = 'text_624ea7c29103fd010732ab7d'

export const INTEGRATION_CONNECTION_SILENT_ERROR_CODES = [
  LagoApiError.UnprocessableEntity,
  PspErrorCode.ThirdPartyError,
]

const SERVER_ERROR_MESSAGES = {
  value_is_mandatory: INTEGRATION_CONNECTION_REQUIRED_ERROR,
}

type FieldError = { message: string; path: string[] }

export const getIntegrationConnectionFieldErrors = (
  errors: readonly GraphQLFormattedError[] | undefined,
  fieldNames: readonly string[],
): Record<string, FieldError> => {
  const details = errors?.[0]?.extensions?.details

  return fieldNames.reduce<Record<string, FieldError>>((fieldErrors, fieldName) => {
    const message = getDetailError(details, fieldName, SERVER_ERROR_MESSAGES)

    if (message) {
      fieldErrors[fieldName] = { message, path: [fieldName] }
    }

    return fieldErrors
  }, {})
}

export const hasIntegrationConnectionGlobalError = (
  errors: readonly GraphQLFormattedError[] | undefined,
): boolean =>
  errors?.some((error) => error.extensions?.code === PspErrorCode.ThirdPartyError) || false

const SILENT_ERROR_CODES: readonly string[] = INTEGRATION_CONNECTION_SILENT_ERROR_CODES

// The update silences these codes, so one that maps to no field would otherwise leave the dialog
// open with no feedback: it falls back to the global error.
export const shouldShowIntegrationConnectionGlobalError = (
  errors: readonly GraphQLFormattedError[] | undefined,
  fieldErrors: Record<string, unknown>,
): boolean => {
  if (hasIntegrationConnectionGlobalError(errors)) return true
  if (Object.keys(fieldErrors).length) return false

  return (
    errors?.some((error) => SILENT_ERROR_CODES.includes(String(error.extensions?.code))) || false
  )
}
