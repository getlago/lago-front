import { AnyFormApi } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'

import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'

export const SANDBOX_STRIPE_TEST_KEYS_MESSAGE = 'text_17960424387034w219aw89ig'
export const SANDBOX_GOCARDLESS_SANDBOX_TOKENS_MESSAGE = 'text_17960424387045z5ker72tam'
export const SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE = 'text_1796042438705taphnbz2au9'
export const SANDBOX_ADYEN_TEST_ENVIRONMENT_MESSAGE = 'text_1796044871206q3kd8zmw1xa'
export const SANDBOX_FLUTTERWAVE_TEST_KEYS_MESSAGE = 'text_1796796054697nsq6hfbn9zx'

export const SANDBOX_CREDENTIALS_ERROR_CONTEXT = {
  silentErrorDetails: [LagoApiError.SandboxRequiresTestCredentials],
}

type MutationResultWithErrors = {
  errors?: readonly GraphQLFormattedError[] | null
}

const awaitSandboxCredentialsRefusal = async <TResult extends MutationResultWithErrors>({
  field,
  mutate,
}: {
  field?: string
  mutate: () => Promise<TResult>
}): Promise<{ result: TResult; isSandboxRefusal: boolean }> => {
  const result = await mutate()

  return {
    result,
    isSandboxRefusal: !!hasDefinedGQLError(
      'SandboxRequiresTestCredentials',
      result.errors ?? undefined,
      field,
    ),
  }
}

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
  const { result, isSandboxRefusal } = await awaitSandboxCredentialsRefusal({ field, mutate })

  if (isSandboxRefusal) {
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
  const { result, isSandboxRefusal } = await awaitSandboxCredentialsRefusal({ field, mutate })

  if (message && isSandboxRefusal) {
    addToast({ severity: 'danger', translateKey: message })
  }

  return result
}
