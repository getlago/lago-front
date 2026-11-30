import { AnyFormApi } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'

import { hasDefinedGQLError } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'

export const SANDBOX_STRIPE_TEST_KEYS_MESSAGE = 'text_17960424387034w219aw89ig'
export const SANDBOX_GOCARDLESS_SANDBOX_TOKENS_MESSAGE = 'text_17960424387045z5ker72tam'
export const SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE = 'text_1796042438705taphnbz2au9'
export const SANDBOX_ADYEN_TEST_ENVIRONMENT_MESSAGE = 'text_1796044871206q3kd8zmw1xa'
export const SANDBOX_FLUTTERWAVE_TEST_KEYS_MESSAGE = 'text_1796796054697nsq6hfbn9zx'

export const SANDBOX_CREDENTIALS_ERROR_CONTEXT = {
  silentErrorDetails: [LagoApiError.SandboxRequiresTestCredentials],
}

export const applySandboxCredentialsError = (
  formApi: AnyFormApi,
  errors: readonly GraphQLFormattedError[] | undefined,
  field: string,
  message: string,
): void => {
  if (!hasDefinedGQLError('SandboxRequiresTestCredentials', errors, field)) return

  formApi.setErrorMap({ onDynamic: { fields: { [field]: { message, path: [field] } } } })
}
