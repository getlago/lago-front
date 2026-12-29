import { ApolloError } from '@apollo/client'
import { AnyFormApi } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'

import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'

export const SANDBOX_STRIPE_TEST_KEYS_MESSAGE = 'text_17960424387034w219aw89ig'
export const SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE = 'text_1796042438705taphnbz2au9'
export const SANDBOX_ADYEN_TEST_ENVIRONMENT_MESSAGE = 'text_1796044871206q3kd8zmw1xa'
export const SANDBOX_FLUTTERWAVE_TEST_KEYS_MESSAGE = 'text_1796796054697nsq6hfbn9zx'
export const SANDBOX_WHOP_CREDENTIALS_MESSAGE = 'text_1796937915768tsdyod7w1si'
export const SANDBOX_FONOA_TEST_ENVIRONMENT_MESSAGE = 'text_1797889460615vt1enukod8d'

export const SANDBOX_CREDENTIALS_ERROR_CONTEXT = {
  silentErrorCodes: [LagoApiError.PaymentProviderUnavailableInSandbox],
  silentErrorDetailsAllMatch: [LagoApiError.SandboxRequiresTestCredentials],
}

type MutationResultWithErrors = {
  errors?: readonly GraphQLFormattedError[] | null
}

export const isProviderUnavailableInSandbox = (
  errors: ApolloError | readonly GraphQLFormattedError[] | null | undefined,
): boolean => !!hasDefinedGQLError('PaymentProviderUnavailableInSandbox', errors ?? undefined)

const isCredentialsRefusal = (
  errors: readonly GraphQLFormattedError[] | null | undefined,
  field?: string,
): boolean => !!hasDefinedGQLError('SandboxRequiresTestCredentials', errors ?? undefined, field)

export const applySandboxCredentialsError = async <TResult extends MutationResultWithErrors>({
  formApi,
  field,
  message,
  mutate,
}: {
  formApi: AnyFormApi
  field: string
  message: string
  mutate: () => Promise<TResult>
}): Promise<TResult> => {
  const result = await mutate()

  if (isCredentialsRefusal(result.errors, field) || isProviderUnavailableInSandbox(result.errors)) {
    formApi.setErrorMap({ onDynamic: { fields: { [field]: { message, path: [field] } } } })
  }

  return result
}

export const notifySandboxCredentialsError = async <TResult extends MutationResultWithErrors>({
  field,
  message,
  mutate,
}: {
  field?: string
  message: string | undefined
  mutate: () => Promise<TResult>
}): Promise<TResult> => {
  const result = await mutate()
  const isSandboxRefusal =
    isCredentialsRefusal(result.errors, field) || isProviderUnavailableInSandbox(result.errors)

  if (message && isSandboxRefusal) {
    addToast({ severity: 'danger', translateKey: message })
  }

  return result
}
