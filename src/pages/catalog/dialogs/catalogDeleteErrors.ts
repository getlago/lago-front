import { GraphQLFormattedError } from 'graphql'

import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'

export const CATALOG_DELETE_ERROR_CONTEXT = {
  silentErrorDetails: [LagoApiError.AttachedToPlanOrSubscription],
}

export const notifyCatalogDeleteError = (errors?: readonly GraphQLFormattedError[]): boolean => {
  if (!hasDefinedGQLError('AttachedToPlanOrSubscription', errors)) return false

  addToast({
    severity: 'danger',
    translateKey: 'text_1797872577000a1b2c3d4e5f',
  })

  return true
}
