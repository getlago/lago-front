import { GraphQLFormattedError } from 'graphql'

import { addToast, getGraphQLErrorCode, hasDefinedGQLError } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'

import {
  NOTE_REQUIRED_MESSAGE,
  NOTE_TOO_LONG_MESSAGE,
  REACTIVATION_NOTE_REQUIRED_MESSAGE,
} from './organizationActivationSchema'

type ActivationRefusalCode =
  | LagoApiError.SelfServeDisabled
  | LagoApiError.SandboxCannotBeDeactivated
  | LagoApiError.OrganizationAlreadyDeactivated
  | LagoApiError.OrganizationNotDeactivated
  | LagoApiError.NotFound

const ACTIVATION_REFUSAL_MESSAGES: Record<ActivationRefusalCode, string> = {
  [LagoApiError.SelfServeDisabled]:
    'Self-serve is not enabled on this deployment, so organizations cannot be deactivated.',
  [LagoApiError.SandboxCannotBeDeactivated]:
    'A sandbox cannot be deactivated. Deactivate its production organization instead.',
  [LagoApiError.OrganizationAlreadyDeactivated]: 'This organization is already deactivated.',
  [LagoApiError.OrganizationNotDeactivated]: 'This organization is not deactivated.',
  [LagoApiError.NotFound]: 'This organization no longer exists.',
}

const isActivationRefusalCode = (code: string): code is ActivationRefusalCode =>
  Object.hasOwn(ACTIVATION_REFUSAL_MESSAGES, code)

export const ACTIVATION_SILENT_ERROR_CODES: LagoApiError[] = [
  ...Object.values(LagoApiError).filter(isActivationRefusalCode),
  LagoApiError.UnprocessableEntity,
]

const OUTDATED_ACTIVATION_CODES: string[] = [
  LagoApiError.OrganizationAlreadyDeactivated,
  LagoApiError.OrganizationNotDeactivated,
]

// The status changed since the page loaded: the dialog refreshes the page and closes.
export const isOutdatedActivationState = (errors: readonly GraphQLFormattedError[]): boolean =>
  OUTDATED_ACTIVATION_CODES.includes(getGraphQLErrorCode(errors[0]?.extensions))

export const ACTIVATION_FAILED_MESSAGE = 'Failed to save the change. Please try again.'

const getNoteError = (
  errors: readonly GraphQLFormattedError[],
  requiredMessage: string,
): string | null => {
  if (hasDefinedGQLError('ValueIsMandatory', errors, 'note')) return requiredMessage
  if (hasDefinedGQLError('ValueIsTooLong', errors, 'note')) return NOTE_TOO_LONG_MESSAGE

  return null
}

const getActivationErrorMessage = (errors: readonly GraphQLFormattedError[]): string | null => {
  const code = getGraphQLErrorCode(errors[0]?.extensions)

  if (isActivationRefusalCode(code)) return ACTIVATION_REFUSAL_MESSAGES[code]

  // Unsilenced codes already get the global error toast
  if (!ACTIVATION_SILENT_ERROR_CODES.some((silentCode) => silentCode === code)) return null

  return ACTIVATION_FAILED_MESSAGE
}

export const reportActivationErrors = (
  errors: readonly GraphQLFormattedError[],
  setNoteError: (message: string) => void,
  { reactivation = false }: { reactivation?: boolean } = {},
): void => {
  const noteError = getNoteError(
    errors,
    reactivation ? REACTIVATION_NOTE_REQUIRED_MESSAGE : NOTE_REQUIRED_MESSAGE,
  )

  if (noteError) {
    setNoteError(noteError)

    return
  }

  const message = getActivationErrorMessage(errors)

  if (message) addToast({ severity: 'danger', message })
}

export const toastActivationNetworkError = (error: unknown): never => {
  addToast({ severity: 'danger', message: ACTIVATION_FAILED_MESSAGE })

  throw error
}
