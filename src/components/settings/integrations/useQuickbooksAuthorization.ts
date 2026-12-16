import { useRef } from 'react'

import { IntegrationTypeEnum } from '~/generated/graphql'

import { useNangoConnect } from './useNangoConnect'
import { notifyQuickbooksAuthError } from './utils'

type AuthorizedConnection = { connectionId: string; sandbox: boolean }

// The QuickBooks login of a new connection. A login is kept until `reset`, so a create refused for
// a form reason is submitted again with the same connection instead of asking to log in again.
export const useQuickbooksAuthorization = () => {
  const { connect } = useNangoConnect()
  const authorizedRef = useRef<AuthorizedConnection | null>(null)

  const reset = () => {
    authorizedRef.current = null
  }

  // Resolves the connection id, or null when no login happened.
  const authorize = async (sandbox: boolean): Promise<string | null> => {
    if (authorizedRef.current?.sandbox === sandbox) return authorizedRef.current.connectionId

    try {
      const connectionId = await connect({
        integrationType: IntegrationTypeEnum.Quickbooks,
        sandbox,
      })

      authorizedRef.current = { connectionId, sandbox }

      return connectionId
    } catch (error) {
      notifyQuickbooksAuthError(error)

      return null
    }
  }

  return { authorize, reset }
}
