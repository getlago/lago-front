import { ApolloError } from '@apollo/client'
import { GraphQLFormattedError } from 'graphql'

import { LagoApiError } from '~/generated/graphql'

import { addToast } from './reactiveVars/toastVar'

export enum PspErrorCode {
  ThirdPartyError = 'third_party_error',
}

export interface LagoGQLError extends GraphQLFormattedError {
  extensions: {
    code: LagoApiError | PspErrorCode
    details: Record<string, string[]>
  }
}

export const AUTH_ERRORS: LagoApiError[] = [
  LagoApiError.ExpiredJwtToken,
  LagoApiError.TokenEncodingError,
  LagoApiError.Unauthorized,
]

export const ERROR_LINK_SILENCED_CODES: LagoApiError[] = [
  LagoApiError.Forbidden,
  LagoApiError.OrganizationInactive,
  LagoApiError.OrganizationPendingDeletion,
]

export const extractThirdPartyErrorMessage = (
  errorObject?: ApolloError | readonly GraphQLFormattedError[],
): string | undefined => {
  if (!errorObject) return undefined

  const errors = ((errorObject as ApolloError)?.graphQLErrors ||
    errorObject ||
    []) as LagoGQLError[]

  if (!errors?.length) return undefined

  const { code, details } = errors[0]?.extensions as LagoGQLError['extensions']

  if (code !== PspErrorCode.ThirdPartyError || !details?.error) return undefined

  const errorDetail = details.error

  return Array.isArray(errorDetail) ? errorDetail[0] : errorDetail
}

const UNKNOWN_ERROR_IDENTIFIER = 'unknown'

// `extensions.code` is untyped by the GraphQL spec, so narrow it before using it
// as a Sentry tag or fingerprint component.
export const getGraphQLErrorCode = (extensions?: GraphQLFormattedError['extensions']): string =>
  typeof extensions?.code === 'string' ? extensions.code : UNKNOWN_ERROR_IDENTIFIER

// Sentry groups by the error message by default, so the generic HTTP messages the
// API returns ("Method Not Allowed", "Unprocessable Entity", ...) collapse unrelated
// failures into a single issue. Group per operation + error code instead.
export const buildGraphQLErrorFingerprint = (
  operationName: string | undefined,
  errorCode: string,
): Array<string> => ['graphql-error', operationName || UNKNOWN_ERROR_IDENTIFIER, errorCode]

/**
 * Whether a GraphQL error was declared silent by the operation's context:
 * either its top-level code is listed in `silentErrorCodes`, or one of its
 * detail codes is listed in `silentErrorDetails`. Silent errors are the ones
 * the caller handles itself, so the global error link neither toasts nor
 * reports them to Sentry. Detail-level silencing exists for errors sharing a
 * generic top-level code (a handled validation rule is `unprocessable_entity`
 * like any other 422, only its details tell it apart).
 */
export const isSilencedGQLError = ({
  extensions,
  silentErrorCodes,
  silentErrorDetails,
  silentErrorDetailsAllMatch = [],
}: {
  extensions?: GraphQLFormattedError['extensions']
  silentErrorCodes: unknown[]
  silentErrorDetails: unknown[]
  silentErrorDetailsAllMatch?: unknown[]
}): boolean => {
  if (silentErrorCodes.includes(extensions?.code)) return true

  const details = (extensions?.details || {}) as LagoGQLError['extensions']['details']
  const detailCodes = Object.values(details).flat()

  if (silentErrorDetails.some((code) => detailCodes.includes(code as string))) return true

  if (!silentErrorDetailsAllMatch.length || !detailCodes.length) return false

  return detailCodes.every((code) => silentErrorDetailsAllMatch.includes(code))
}

// The codes the global error link silences for an operation: its own, plus
// the auth and access errors it always silences.
export const getErrorLinkSilencedCodes = (silentErrorCodes: unknown[]): unknown[] => [
  ...silentErrorCodes,
  ...AUTH_ERRORS,
  ...ERROR_LINK_SILENCED_CODES,
]

// Whether the global error link stayed silent on an operation's first error,
// so the caller shows it itself; otherwise the link already toasted it.
export const isSilencedByErrorLink = (
  errors: readonly GraphQLFormattedError[],
  silentErrorCodes: unknown[],
): boolean =>
  isSilencedGQLError({
    extensions: errors[0]?.extensions,
    silentErrorCodes: getErrorLinkSilencedCodes(silentErrorCodes),
    silentErrorDetails: [],
  })

export const getDetailError = (
  details: unknown,
  field: string,
  messages: Record<string, string>,
): string | undefined => {
  if (typeof details !== 'object' || details === null) return undefined

  const codes = Object.entries(details).find(([key]) => key === field)?.[1]

  if (!Array.isArray(codes)) return undefined

  return codes.map((code) => (typeof code === 'string' ? messages[code] : undefined)).find(Boolean)
}

// --------------------- Graphql errors checker ---------------------
export const hasDefinedGQLError = (
  errorCode: keyof typeof LagoApiError,
  errorObject?: ApolloError | readonly GraphQLFormattedError[],
  key?: string,
) => {
  if (!errorObject) return false

  const errors = ((errorObject as ApolloError)?.graphQLErrors ||
    errorObject ||
    []) as LagoGQLError[]

  if (!errors?.length) return false

  const { code, details } = errors[0]?.extensions as LagoGQLError['extensions']

  if (!!details) {
    return key
      ? (details[key] || '').includes(LagoApiError[errorCode])
      : Object.values(details)
          .reduce((acc, fieldKey) => {
            return [...acc, ...fieldKey]
          }, [])
          .includes(LagoApiError[errorCode])
  }

  if (!!code) {
    return code === LagoApiError[errorCode]
  }
}

export const onNetworkError = (error: Error): void => {
  if (!(error instanceof ApolloError) || !error.networkError) return

  addToast({ severity: 'danger', translateKey: 'text_622f7a3dc32ce100c46a5154' })
}

const SENSITIVE_VARIABLE_KEY = /secret|api_?key|password|token|private_?key/i
const REDACTED_VALUE = '[Filtered]'

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === '[object Object]'

export const redactSensitiveVariables = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(redactSensitiveVariables)
  if (!isPlainObject(value)) return value

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      SENSITIVE_VARIABLE_KEY.test(key) && entry !== null && entry !== undefined
        ? REDACTED_VALUE
        : redactSensitiveVariables(entry),
    ]),
  )
}
