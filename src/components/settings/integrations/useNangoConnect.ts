import { gql } from '@apollo/client'
import type { AuthOptions } from '@nangohq/frontend'

import { PspErrorCode } from '~/core/apolloClient'
import {
  IntegrationTypeEnum,
  LagoApiError,
  useCreateNangoConnectSessionMutation,
  useCreateNangoReconnectSessionMutation,
} from '~/generated/graphql'

gql`
  mutation createNangoConnectSession($input: CreateNangoConnectSessionInput!) {
    createNangoConnectSession(input: $input) {
      token
      providerConfigKey
    }
  }

  mutation createNangoReconnectSession($input: CreateNangoReconnectSessionInput!) {
    createNangoReconnectSession(input: $input) {
      token
      providerConfigKey
    }
  }
`

export type NangoConnectIntegrationType =
  | IntegrationTypeEnum.Anrok
  | IntegrationTypeEnum.Avalara
  | IntegrationTypeEnum.Hubspot
  | IntegrationTypeEnum.Netsuite
  | IntegrationTypeEnum.Quickbooks
  | IntegrationTypeEnum.Xero

type ConnectParams = {
  integrationType: NangoConnectIntegrationType
  sandbox?: boolean
  options?: AuthOptions
}

// Each dialog shows its own message when there is no session, so the global toast stays silent.
export const NANGO_CONNECT_SILENT_ERROR_CODES = [
  PspErrorCode.ThirdPartyError,
  LagoApiError.PremiumIntegrationMissing,
]

export class NangoConnectSessionError extends Error {}

// Authorizes a new Nango connection through a connect session and resolves its id. Throws a
// NangoConnectSessionError when the API gives no session, the Nango AuthError when the login fails.
export const useNangoConnect = () => {
  const [createSession] = useCreateNangoConnectSessionMutation()
  const [createReconnectSession] = useCreateNangoReconnectSessionMutation()

  const connect = async ({ integrationType, sandbox, options }: ConnectParams): Promise<string> => {
    const { data } = await createSession({
      variables: { input: { integrationType, sandbox } },
      context: { silentErrorCodes: NANGO_CONNECT_SILENT_ERROR_CODES },
    })
    const session = data?.createNangoConnectSession

    if (!session?.token) throw new NangoConnectSessionError('Nango connect session unavailable')

    const Nango = (await import('@nangohq/frontend')).default
    const nango = new Nango({ connectSessionToken: session.token })
    const { connectionId } = await nango.auth(session.providerConfigKey, options)

    return connectionId
  }

  // Re-authorizes an existing connection through a connect session scoped to it by its integration record,
  // so the login reopens only for a connection of the organization. Throws like connect when it cannot.
  const reconnect = async ({ integrationId }: { integrationId: string }): Promise<void> => {
    const { data } = await createReconnectSession({
      variables: { input: { id: integrationId } },
      context: { silentErrorCodes: NANGO_CONNECT_SILENT_ERROR_CODES },
    })
    const session = data?.createNangoReconnectSession

    if (!session?.token) throw new NangoConnectSessionError('Nango connect session unavailable')

    const Nango = (await import('@nangohq/frontend')).default
    const nango = new Nango({ connectSessionToken: session.token })

    await nango.reconnect(session.providerConfigKey)
  }

  return { connect, reconnect }
}
