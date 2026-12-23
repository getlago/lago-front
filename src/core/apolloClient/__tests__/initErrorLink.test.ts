import { DefaultContext, Operation } from '@apollo/client'
import { ErrorResponse } from '@apollo/client/link/error'
import { captureException } from '@sentry/react'
import { GraphQLFormattedError, parse } from 'graphql'

import { addToast, pendingDeletionOrganizationIdsVar } from '~/core/apolloClient/reactiveVars'
import { LagoApiError } from '~/generated/graphql'

import { initializeApolloClient, setAuthErrorHandler } from '../init'

type ErrorHandler = (response: ErrorResponse) => void

const mockErrorHandler: { current: ErrorHandler | null } = { current: null }

jest.mock('@apollo/client/link/error', () => {
  const { ApolloLink } = jest.requireActual('@apollo/client')

  return {
    onError: (handler: ErrorHandler) => {
      mockErrorHandler.current = handler

      return new ApolloLink()
    },
  }
})

jest.mock('~/core/apolloClient/reactiveVars', () => ({
  ...jest.requireActual('~/core/apolloClient/reactiveVars'),
  addToast: jest.fn(),
}))

jest.mock('../cachePersistor', () => ({
  setupCachePersistor: jest.fn(),
}))

jest.mock('../cableConsumer', () => {
  const { ApolloLink } = jest.requireActual('@apollo/client')

  return {
    CableSubscriptionError: class CableSubscriptionError extends Error {},
    createCableLink: () => new ApolloLink(),
    refreshCableConsumer: jest.fn(),
  }
})

jest.mock('@sentry/react', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
}))

// Built with parse, not gql: codegen validates every gql document against the API schema.
const QUERY = parse('mutation updateSomething { updateSomething }')

const buildOperation = (context: DefaultContext = {}): Operation =>
  ({
    query: QUERY,
    operationName: 'updateSomething',
    variables: {},
    getContext: () => context,
  }) as unknown as Operation

const triggerGraphQLError = (code: string, context?: DefaultContext): void => {
  const graphQLErrors: GraphQLFormattedError[] = [{ message: 'Error', extensions: { code } }]

  mockErrorHandler.current?.({
    graphQLErrors,
    operation: buildOperation(context),
    forward: jest.fn(),
  } as unknown as ErrorResponse)
}

const getLastToastTranslateKey = (): string | undefined =>
  (jest.mocked(addToast).mock.lastCall?.[0] as { translateKey?: string } | undefined)?.translateKey

describe('initializeApolloClient error link', () => {
  beforeAll(async () => {
    await initializeApolloClient()
  })

  let warnSpy: jest.SpyInstance

  beforeEach(() => {
    jest.clearAllMocks()
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GIVEN the client is initialized', () => {
    it('THEN should register an error handler', () => {
      expect(mockErrorHandler.current).toEqual(expect.any(Function))
    })
  })

  describe('GIVEN a GraphQL error with the sandbox managed by production code', () => {
    describe('WHEN the operation does not silence it', () => {
      it('THEN should show a single danger toast', () => {
        triggerGraphQLError(LagoApiError.SandboxManagedByProduction)

        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })

      it('THEN should not report the error to Sentry', () => {
        triggerGraphQLError(LagoApiError.SandboxManagedByProduction)

        expect(captureException).not.toHaveBeenCalled()
      })

      it('THEN should still log the error like any other GraphQL error', () => {
        triggerGraphQLError(LagoApiError.SandboxManagedByProduction)

        expect(warnSpy).toHaveBeenCalledWith(
          expect.stringContaining(LagoApiError.SandboxManagedByProduction),
        )
      })

      it('THEN should use a dedicated message instead of the generic error toast', () => {
        triggerGraphQLError(LagoApiError.InternalError)

        const genericTranslateKey = getLastToastTranslateKey()

        jest.mocked(addToast).mockClear()
        triggerGraphQLError(LagoApiError.SandboxManagedByProduction)

        expect(addToast).toHaveBeenCalledTimes(1)

        const sandboxTranslateKey = getLastToastTranslateKey()

        expect(sandboxTranslateKey).toEqual(expect.any(String))
        expect(sandboxTranslateKey).not.toBe(genericTranslateKey)
      })
    })

    describe('WHEN the operation sets silentError', () => {
      it('THEN should neither toast nor report the error', () => {
        triggerGraphQLError(LagoApiError.SandboxManagedByProduction, { silentError: true })

        expect(addToast).not.toHaveBeenCalled()
        expect(captureException).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the operation lists the code in silentErrorCodes', () => {
      it('THEN should neither toast nor report the error', () => {
        triggerGraphQLError(LagoApiError.SandboxManagedByProduction, {
          silentErrorCodes: [LagoApiError.SandboxManagedByProduction],
        })

        expect(addToast).not.toHaveBeenCalled()
        expect(captureException).not.toHaveBeenCalled()
      })

      // Callers pass module constants here and read them back after the error.
      it('THEN should leave the operation array unchanged', () => {
        const silentErrorCodes = [LagoApiError.SandboxManagedByProduction]

        triggerGraphQLError(LagoApiError.Forbidden, { silentErrorCodes })

        expect(silentErrorCodes).toEqual([LagoApiError.SandboxManagedByProduction])
      })
    })
  })

  describe('GIVEN an unauthorized GraphQL error', () => {
    const onAuthError = jest.fn()

    beforeEach(() => {
      setAuthErrorHandler(onAuthError)
    })

    afterEach(() => {
      window.history.pushState({}, '', '/')
    })

    describe('WHEN it happens on an admin page', () => {
      it('THEN should run the auth error handler', () => {
        window.history.pushState({}, '', '/acme/customers')
        triggerGraphQLError(LagoApiError.Unauthorized)

        expect(onAuthError).toHaveBeenCalledTimes(1)
      })
    })

    describe.each([
      ['the agent claim page', '/agent-claim/storefront-id'],
      ['the customer portal', '/customer-portal/portal-token'],
    ])('WHEN it happens on %s', (_, pathname) => {
      it('THEN should keep the admin session', () => {
        window.history.pushState({}, '', pathname)
        triggerGraphQLError(LagoApiError.Unauthorized)

        expect(onAuthError).not.toHaveBeenCalled()
      })
    })
  })

  describe.each([
    ['forbidden', LagoApiError.Forbidden],
    ['organization inactive', LagoApiError.OrganizationInactive],
    ['organization pending deletion', LagoApiError.OrganizationPendingDeletion],
  ])('GIVEN a GraphQL error with the %s code', (_, code) => {
    describe('WHEN the operation does not silence it', () => {
      it('THEN should neither toast nor report the error', () => {
        triggerGraphQLError(code)

        expect(addToast).not.toHaveBeenCalled()
        expect(captureException).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a GraphQL error with another code', () => {
    describe('WHEN the operation does not silence it', () => {
      it('THEN should report the error to Sentry and show the generic danger toast', () => {
        triggerGraphQLError(LagoApiError.InternalError)

        expect(captureException).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })
    })
  })

  describe('GIVEN a GraphQL error with the organization pending deletion code', () => {
    const ORGANIZATION_ID = 'closed-org'
    const headers = { 'x-lago-organization': ORGANIZATION_ID }

    beforeEach(() => {
      pendingDeletionOrganizationIdsVar([])
    })

    describe('WHEN the operation was sent for an organization', () => {
      it('THEN should record that organization as pending deletion once', () => {
        triggerGraphQLError(LagoApiError.OrganizationPendingDeletion, { headers })
        triggerGraphQLError(LagoApiError.OrganizationPendingDeletion, { headers })

        expect(pendingDeletionOrganizationIdsVar()).toEqual([ORGANIZATION_ID])
      })

      it('THEN should keep the organizations recorded before', () => {
        pendingDeletionOrganizationIdsVar(['other-closed-org'])

        triggerGraphQLError(LagoApiError.OrganizationPendingDeletion, { headers })

        expect(pendingDeletionOrganizationIdsVar()).toEqual(['other-closed-org', ORGANIZATION_ID])
      })
    })

    describe('WHEN the operation lists the code in silentErrorCodes', () => {
      it('THEN should not record the organization sent with it', () => {
        triggerGraphQLError(LagoApiError.OrganizationPendingDeletion, {
          headers,
          silentErrorCodes: [LagoApiError.OrganizationPendingDeletion],
        })

        expect(pendingDeletionOrganizationIdsVar()).toEqual([])
      })
    })

    describe('WHEN the operation was sent without an organization', () => {
      it('THEN should record nothing', () => {
        triggerGraphQLError(LagoApiError.OrganizationPendingDeletion, { headers: {} })

        expect(pendingDeletionOrganizationIdsVar()).toEqual([])
      })
    })

    describe('WHEN another code is answered for an organization', () => {
      it('THEN should record nothing', () => {
        triggerGraphQLError(LagoApiError.OrganizationInactive, { headers })

        expect(pendingDeletionOrganizationIdsVar()).toEqual([])
      })
    })
  })
})
