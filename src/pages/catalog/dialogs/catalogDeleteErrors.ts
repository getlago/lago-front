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
    translateKey: 'text_1798038530872th51n011bp6',
  })

  return true
}
