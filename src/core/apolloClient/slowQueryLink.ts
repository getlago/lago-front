import { ApolloLink } from '@apollo/client'
import { getMainDefinition } from '@apollo/client/utilities'
import { captureMessage } from '@sentry/react'

import { getCurrentOrganizationId } from '~/core/apolloClient/reactiveVars'

import { redactSensitiveVariables } from './errorUtils'

export const SLOW_QUERY_THRESHOLD_MS = 8000

// Must sit after the RetryLink: it re-forwards the same operation on every retry.
export const attemptCountLink = new ApolloLink((operation, forward) => {
  const { attempts = 0 } = operation.getContext()

  operation.setContext({ attempts: attempts + 1 })

  return forward(operation)
})

// Sits before the RetryLink, so durationMs is the total wall-clock time the user waited,
// retries included: `attempts` tells a slow backend apart from a flaky network.
export const slowQueryLink = new ApolloLink((operation, forward) => {
  const definition = getMainDefinition(operation.query)
  const operationType = definition.kind === 'OperationDefinition' ? definition.operation : 'unknown'

  if (operationType === 'subscription') return forward(operation)

  const { disableSlowQueryTracking = false } = operation.getContext()

  if (disableSlowQueryTracking) return forward(operation)

  const startTime = performance.now()

  return forward(operation).map((response) => {
    const durationMs = performance.now() - startTime

    if (durationMs > SLOW_QUERY_THRESHOLD_MS) {
      const { attempts = 1 } = operation.getContext()

      captureMessage(
        `Slow GraphQL operation: ${operation.operationName || 'unknown'} (${(durationMs / 1000).toFixed(2)}s)`,
        {
          level: 'warning',
          tags: {
            slowQuery: true,
            operation: operationType,
            operationName: operation.operationName || 'unknown',
            organizationId: getCurrentOrganizationId() || 'unknown',
            retried: attempts > 1,
          },
          extra: {
            durationMs: Math.round(durationMs),
            thresholdMs: SLOW_QUERY_THRESHOLD_MS,
            attempts,
            variables: redactSensitiveVariables(operation.variables),
          },
          fingerprint: ['slow-graphql', operation.operationName || 'unknown'],
        },
      )
    }

    return response
  })
})
