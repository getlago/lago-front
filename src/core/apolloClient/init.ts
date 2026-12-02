import { ApolloClient, ApolloLink, Operation, split } from '@apollo/client'
import { onError } from '@apollo/client/link/error'
import { RetryLink } from '@apollo/client/link/retry'
import { getMainDefinition } from '@apollo/client/utilities'
import { captureException, captureMessage } from '@sentry/react'
import ApolloLinkTimeout from 'apollo-link-timeout'
import { createUploadLink } from 'apollo-upload-client'

// IMPORTANT: Keep reactiveVars import before cacheUtils
import {
  addToast,
  AUTH_TOKEN_LS_KEY,
  envGlobalVar,
  getCurrentOrganizationId,
  updateAuthTokenVar,
} from '~/core/apolloClient/reactiveVars'
import { buildWebSocketUrl } from '~/core/apolloClient/websocketUrl'
import { isPublicTokenPath } from '~/core/router/utils/isPublicTokenPath'
import { getItemFromLS } from '~/core/utils/localStorage'
import { LagoApiError } from '~/generated/graphql'

import { buildAuthHeaders } from './authHeaders'
import { CableSubscriptionError, createCableLink, refreshCableConsumer } from './cableConsumer'
import { cache } from './cache'
import { setupCachePersistor } from './cachePersistor'
import { omitDeep } from './cacheUtils'
import {
  buildGraphQLErrorFingerprint,
  getGraphQLErrorCode,
  isSilencedGQLError,
  redactSensitiveVariables,
} from './errorUtils'
import { resolvers, typeDefs } from './graphqlResolvers'

const AUTH_ERRORS = [
  LagoApiError.ExpiredJwtToken,
  LagoApiError.TokenEncodingError,
  LagoApiError.Unauthorized,
]

export const ERROR_LINK_SILENCED_CODES: LagoApiError[] = [
  LagoApiError.Forbidden,
  LagoApiError.OrganizationInactive,
]

const TIMEOUT = 300000 // 5 minutes timeout
const SLOW_QUERY_THRESHOLD_MS = 8000 // threshold for considering a query as "slow" and logging it in Sentry

const { apiUrl, appVersion } = envGlobalVar()

const { cableUrl } = buildWebSocketUrl(apiUrl)
const subscriptionLink = createCableLink(cableUrl)

const hasSubscriptionOperation = ({ query }: Operation) => {
  const definition = getMainDefinition(query)

  return definition.kind === 'OperationDefinition' && definition.operation === 'subscription'
}

// Callback for handling auth errors - will be set by the App component
let onAuthError: (() => void) | null = null

export const setAuthErrorHandler = (handler: () => void) => {
  onAuthError = handler
}

export const initializeApolloClient = async () => {
  const authLink = new ApolloLink((operation, forward) => {
    const { headers } = operation.getContext()

    operation.setContext({
      headers: {
        ...headers,
        ...buildAuthHeaders(window.location.pathname),
      },
    })

    return forward(operation)
  })

  // Response interceptor to catch new tokens from backend if a new one is given
  const tokenRefreshLink = new ApolloLink((operation, forward) => {
    return forward(operation).map((response) => {
      const { response: httpResponse } = operation.getContext()

      if (!!httpResponse?.headers) {
        const newToken = httpResponse.headers.get('X-Lago-Token')

        if (newToken) {
          const currentToken = getItemFromLS(AUTH_TOKEN_LS_KEY)

          if (newToken && newToken !== currentToken) {
            updateAuthTokenVar(newToken)
            refreshCableConsumer()
          }
        }
      }

      return response
    })
  })

  const cleanupLink = new ApolloLink((operation, forward) => {
    if (operation.variables && !operation.variables.file) {
      operation.variables = omitDeep(operation.variables, '__typename')
    }
    return forward(operation)
  })

  // Sits before retryLink in the chain, so durationMs is the total wall-clock
  // time the user waited — retries included. Intentional: a query that took 7s
  // because of 2 retries is still bad UX, even if each attempt was "fast".
  const slowQueryLink = new ApolloLink((operation, forward) => {
    const definition = getMainDefinition(operation.query)
    const operationType =
      definition.kind === 'OperationDefinition' ? definition.operation : 'unknown'

    // Subscriptions are long-lived WebSocket streams — duration is not meaningful.
    if (operationType === 'subscription') return forward(operation)

    const { disableSlowQueryTracking = false } = operation.getContext()

    if (disableSlowQueryTracking) return forward(operation)

    const startTime = performance.now()

    return forward(operation).map((response) => {
      const durationMs = performance.now() - startTime

      if (durationMs > SLOW_QUERY_THRESHOLD_MS) {
        captureMessage(
          `Slow GraphQL operation: ${operation.operationName || 'unknown'} (${(durationMs / 1000).toFixed(2)}s)`,
          {
            level: 'warning',
            tags: {
              slowQuery: true,
              operation: operationType,
              operationName: operation.operationName || 'unknown',
              organizationId: getCurrentOrganizationId() || 'unknown',
            },
            extra: {
              durationMs: Math.round(durationMs),
              thresholdMs: SLOW_QUERY_THRESHOLD_MS,
              variables: redactSensitiveVariables(operation.variables),
            },
            fingerprint: ['slow-graphql', operation.operationName || 'unknown'],
          },
        )
      }

      return response
    })
  })

  const timeoutLink = new ApolloLinkTimeout(TIMEOUT)

  const retryLink = new RetryLink({
    delay: {
      initial: 150, // Start with 150ms delay
      max: 5000, // Max delay of 5 seconds
      jitter: true, // Add randomization to prevent thundering herd
    },
    attempts: {
      max: 3, // Retry up to 3 times (4 total attempts including original)
      retryIf: (error, operation) => {
        // Only retry on network errors, not GraphQL errors
        const isNetworkError = !!error && !error.result

        // Don't retry if explicitly disabled via context
        const { disableRetry = false } = operation.getContext()

        if (disableRetry) return false

        // Don't retry AbortErrors (user closed window/tab or navigated away)
        const isAbortError =
          error?.name === 'AbortError' || /signal aborted/i.test(error?.message || '')

        if (isAbortError) return false

        // The API refused the subscription, or the socket was closed on purpose (logout)
        if (error instanceof CableSubscriptionError) return false

        // Retry network errors (connection failures, timeouts, DNS failures)
        // Don't retry GraphQL errors (which have a result)
        return isNetworkError
      },
    },
  })

  const errorLink = onError(({ graphQLErrors, operation }) => {
    const {
      silentError = false,
      silentErrorCodes = [],
      silentErrorDetails = [],
    } = operation.getContext()

    // Silent auth and permissions related errors by default
    const silencedCodes = [...silentErrorCodes, ...AUTH_ERRORS, ...ERROR_LINK_SILENCED_CODES]

    // Get operation type (query/mutation/subscription) for better grouping in Sentry
    const definition = getMainDefinition(operation.query)
    const operationType =
      definition.kind === 'OperationDefinition' ? definition.operation : 'unknown'

    if (graphQLErrors) {
      graphQLErrors.forEach((value) => {
        const { message, path, locations, extensions } = value
        // graphql-ruby copies a refused `$input` into `extensions.value`, credentials included.
        const redactedExtensions = redactSensitiveVariables(extensions) as typeof extensions

        const isUnauthorized = extensions && AUTH_ERRORS.includes(extensions?.code as LagoApiError)

        if (isUnauthorized) {
          // Skip logout on public token pages: they send no admin Bearer, so an
          // authenticated root query failing there must not end the admin session
          const isPublicPath = isPublicTokenPath(window.location.pathname)

          if (!isPublicPath && onAuthError) {
            onAuthError()
          }
        }

        // Capture non-silent GraphQL errors with Sentry
        if (
          !silentError &&
          !isSilencedGQLError({
            extensions,
            silentErrorCodes: silencedCodes,
            silentErrorDetails,
          }) &&
          !isUnauthorized &&
          message !== 'PersistedQueryNotFound'
        ) {
          const errorCode = getGraphQLErrorCode(extensions)

          if (errorCode === LagoApiError.SandboxManagedByProduction) {
            addToast({
              severity: 'danger',
              translateKey: 'text_17942211870635zfjx3ojmyy',
            })
          } else {
            // Create proper Error object for better stack traces
            const graphQLError = new Error(`GraphQL Error: ${message}`)

            graphQLError.name = 'GraphQLError'

            // Capture in Sentry with operation details
            captureException(graphQLError, {
              tags: {
                errorType: 'GraphQLError',
                operation: operationType,
                operationName: operation.operationName || 'unknown',
                errorCode,
              },
              fingerprint: buildGraphQLErrorFingerprint(operation.operationName, errorCode),
              extra: {
                path,
                locations,
                extensions: redactedExtensions,
                // Stringify and truncate to avoid Sentry size limits (default maxValueLength is 250)
                errorDetails: (() => {
                  if (!redactedExtensions?.details) return undefined
                  const MAX_LENGTH = 2000

                  const str =
                    typeof redactedExtensions.details === 'object'
                      ? JSON.stringify(redactedExtensions.details)
                      : String(redactedExtensions.details)

                  return str.length > MAX_LENGTH ? `${str.slice(0, MAX_LENGTH)}...[truncated]` : str
                })(),
                value: redactSensitiveVariables(value),
                variables: redactSensitiveVariables(operation.variables),
                operationQuery: operation.query?.loc?.source?.body || 'unknown',
              },
            })

            addToast({
              severity: 'danger',
              translateKey: 'text_622f7a3dc32ce100c46a5154',
            })
          }
        }

        // eslint-disable-next-line no-console
        console.warn(
          `[GraphQL error]: Message: ${message}, Path: ${path}, Location: ${JSON.stringify(
            locations,
          )}, Extensions: ${JSON.stringify(redactedExtensions)}`,
        )
      })
    }
  })

  const httpLink = createUploadLink({
    uri: `${apiUrl}/graphql`,
  })

  const splitLink = split(hasSubscriptionOperation, subscriptionLink, httpLink)

  await setupCachePersistor(appVersion)

  const link = ApolloLink.from([
    authLink,
    tokenRefreshLink,
    cleanupLink,
    slowQueryLink,
    retryLink,
    timeoutLink,
    errorLink,
    splitLink,
  ])

  const client = new ApolloClient({
    cache,
    link,
    name: 'lago-app',
    version: appVersion,
    typeDefs,
    resolvers,
    devtools: {
      enabled: true,
    },
    defaultOptions: {
      watchQuery: {
        fetchPolicy: 'cache-and-network',
        nextFetchPolicy: 'cache-first',
        errorPolicy: 'all',
      },
      mutate: {
        errorPolicy: 'all',
      },
    },
  })

  return client
}
