import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable } from '@apollo/client'
import { MockedProvider } from '@apollo/client/testing'
import { act, renderHook, waitFor } from '@testing-library/react'
import { GraphQLError } from 'graphql'
import React from 'react'

import {
  GetStripeIntegrationItemsDocument,
  TriggerStripeIntegrationItemsRefetchDocument,
} from '~/generated/graphql'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import {
  useStripeIntegrationItems,
  useStripeIntegrationItemSearch,
} from '../useStripeIntegrationItems'

const INTEGRATION_ID = 'invoicing-integration-1'

const mockAddToast = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (...args: unknown[]) => mockAddToast(...args),
}))

// The app client resolves a mutation that got a GraphQL error instead of rejecting it.
const APP_DEFAULT_OPTIONS = {
  watchQuery: {
    fetchPolicy: 'cache-and-network',
    nextFetchPolicy: 'cache-first',
    errorPolicy: 'all',
  },
  mutate: { errorPolicy: 'all' },
} as const

const createWrapper = (mocks: TestMocksType) => {
  return ({ children }: { children: React.ReactNode }) =>
    AllTheProviders({
      children,
      mocks,
      forceTypenames: true,
      defaultOptions: APP_DEFAULT_OPTIONS,
    })
}

const buildProduct = (id: string, name: string) => ({
  __typename: 'IntegrationItem',
  id,
  externalId: `prod_${id}`,
  externalName: name,
})

const buildGetItemsMock = (
  variables: Record<string, unknown> = {},
  collection: Array<Record<string, unknown>> = [buildProduct('1', 'API calls')],
) => ({
  request: {
    query: GetStripeIntegrationItemsDocument,
    variables: {
      limit: 1000,
      integrationId: INTEGRATION_ID,
      itemType: 'standard',
      ...variables,
    },
  },
  result: {
    data: {
      integrationItems: { __typename: 'IntegrationItemCollection', collection },
    },
  },
})

const buildReloadMock = (collection: Array<Record<string, unknown>> = []) => ({
  request: {
    query: TriggerStripeIntegrationItemsRefetchDocument,
    variables: { input: { integrationId: INTEGRATION_ID } },
  },
  result: {
    data: { fetchIntegrationItems: { __typename: 'IntegrationItemCollection', collection } },
  },
})

const stripeRefusal = new GraphQLError('Unprocessable Entity', {
  extensions: {
    code: 'third_party_error',
    status: 422,
    details: { error: 'Stripe did not return the products' },
  },
})

const reload = async (result: { current: ReturnType<typeof useStripeIntegrationItems> }) => {
  await waitFor(() => expect(result.current.isLoading).toBe(false))

  act(() => {
    result.current.refresh()
  })
}

describe('useStripeIntegrationItems', () => {
  beforeEach(() => {
    mockAddToast.mockClear()
  })

  describe('GIVEN no integrationId', () => {
    it('THEN should not query', () => {
      const { result } = renderHook(() => useStripeIntegrationItems(undefined), {
        wrapper: createWrapper([]),
      })

      expect(result.current.items).toEqual([])
      expect(result.current.isLoading).toBe(false)
      expect(result.current.reloadOutcome).toBeUndefined()
    })
  })

  describe('GIVEN an integrationId', () => {
    describe('WHEN the hook mounts', () => {
      it('THEN should load the stored products, named with their Stripe id and no account code', async () => {
        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: createWrapper([buildGetItemsMock()]),
        })

        expect(result.current.isLoading).toBe(true)

        await waitFor(() => {
          expect(result.current.items).toEqual([
            {
              label: 'API calls',
              description: 'prod_1',
              value: stringifyOptionValue({
                externalId: 'prod_1',
                externalName: 'API calls',
                externalAccountCode: '',
              }),
            },
          ])
        })
        expect(result.current.isLoading).toBe(false)
        expect(result.current.reloadOutcome).toBeUndefined()
      })

      // A reopened drawer finds the list cached and cache-and-network revalidates it, so
      // `loading` alone would spin over the products the field is already showing.
      it('THEN should not report loading while a cached list is revalidating', () => {
        const cache = new InMemoryCache()

        cache.writeQuery({
          query: GetStripeIntegrationItemsDocument,
          variables: { integrationId: INTEGRATION_ID, itemType: 'standard', limit: 1000 },
          data: buildGetItemsMock().result.data,
        })

        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: ({ children }: { children: React.ReactNode }) => (
            <MockedProvider
              mocks={[buildGetItemsMock()]}
              addTypename
              cache={cache}
              defaultOptions={APP_DEFAULT_OPTIONS}
            >
              {children}
            </MockedProvider>
          ),
        })

        expect(result.current.items).toHaveLength(1)
        expect(result.current.isLoading).toBe(false)
      })
    })

    describe('WHEN the products are reloaded', () => {
      it('THEN should read the new list, with nothing to report', async () => {
        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetItemsMock({}, []),
            buildReloadMock([buildProduct('1', 'API calls'), buildProduct('2', 'Platform fee')]),
            buildGetItemsMock({}, [
              buildProduct('1', 'API calls'),
              buildProduct('2', 'Platform fee'),
            ]),
          ]),
        })

        await reload(result)

        await waitFor(() => expect(result.current.isLoading).toBe(true))
        await waitFor(() => expect(result.current.items).toHaveLength(2))
        expect(result.current.isLoading).toBe(false)
        expect(result.current.reloadOutcome).toBeUndefined()
      })

      it('THEN should report an account with no active product', async () => {
        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetItemsMock({}, []),
            buildReloadMock([]),
            buildGetItemsMock({}, []),
          ]),
        })

        await reload(result)

        await waitFor(() => expect(result.current.reloadOutcome).toBe('noProduct'))
        expect(result.current.items).toEqual([])
      })

      it('THEN should report a reload that Stripe refused, keeping the list and raising no toast', async () => {
        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetItemsMock(),
            { request: buildReloadMock().request, result: { errors: [stripeRefusal] } },
            buildGetItemsMock(),
          ]),
        })

        await reload(result)

        await waitFor(() => expect(result.current.reloadOutcome).toBe('failed'))
        expect(result.current.items).toHaveLength(1)
        expect(mockAddToast).not.toHaveBeenCalled()
      })

      it('THEN should report a reload that failed on the network', async () => {
        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetItemsMock(),
            { request: buildReloadMock().request, error: new Error('Network error') },
          ]),
        })

        await reload(result)

        await waitFor(() => expect(result.current.reloadOutcome).toBe('failed'))
        expect(result.current.items).toHaveLength(1)
        expect(mockAddToast).not.toHaveBeenCalled()
      })

      it('THEN should forget a failure once a later reload brings products', async () => {
        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetItemsMock({}, []),
            { request: buildReloadMock().request, error: new Error('Network error') },
            buildReloadMock([buildProduct('1', 'API calls')]),
            buildGetItemsMock(),
          ]),
        })

        await reload(result)
        await waitFor(() => expect(result.current.reloadOutcome).toBe('failed'))

        await reload(result)

        await waitFor(() => expect(result.current.reloadOutcome).toBeUndefined())
        await waitFor(() => expect(result.current.items).toHaveLength(1))
      })

      it('THEN should not start a second reload while one is running', async () => {
        const reloadResult = jest.fn(() => buildReloadMock().result)
        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetItemsMock(),
            { ...buildReloadMock(), newData: reloadResult, maxUsageCount: 2 },
            buildGetItemsMock(),
          ]),
        })

        await waitFor(() => expect(result.current.items).toHaveLength(1))

        act(() => {
          result.current.refresh()
          result.current.refresh()
        })

        await waitFor(() => expect(result.current.reloadOutcome).toBe('noProduct'))
        expect(reloadResult).toHaveBeenCalledTimes(1)
      })

      // The error link reads this context: without it a refused reload raises the generic toast
      // on top of what the field says.
      it('THEN should ask for no toast when Stripe refuses the reload, and only then', async () => {
        const reloadContexts: Array<Record<string, unknown>> = []
        const client = new ApolloClient({
          link: new ApolloLink((operation) => {
            const isReload = operation.operationName === 'triggerStripeIntegrationItemsRefetch'

            if (isReload) reloadContexts.push(operation.getContext())

            return new Observable((observer) => {
              observer.next({
                data: isReload ? buildReloadMock().result.data : buildGetItemsMock().result.data,
              })
              observer.complete()
            })
          }),
          cache: new InMemoryCache(),
          defaultOptions: APP_DEFAULT_OPTIONS,
        })

        const { result } = renderHook(() => useStripeIntegrationItems(INTEGRATION_ID), {
          wrapper: ({ children }: { children: React.ReactNode }) => (
            <ApolloProvider client={client}>{children}</ApolloProvider>
          ),
        })

        await reload(result)

        await waitFor(() => expect(reloadContexts).toHaveLength(1))
        expect(reloadContexts[0].silentErrorCodes).toEqual(['third_party_error'])
      })
    })
  })
})

describe('useStripeIntegrationItemSearch', () => {
  describe('GIVEN no integrationId', () => {
    // `search` stays defined whatever the integrationId: useDebouncedSearch memoises the first
    // one it is handed, so a field that mounted before the id arrived would never search again.
    it('THEN should still expose a search, running no query', async () => {
      const { result } = renderHook(() => useStripeIntegrationItemSearch(undefined), {
        wrapper: createWrapper([]),
      })

      expect(result.current.search).toBeDefined()

      await act(async () => {
        await result.current.search?.({ variables: { searchTerm: 'calls' } })
      })

      expect(result.current.searchResults).toEqual([])
    })

    it('THEN should run the query once the integrationId arrives', async () => {
      const { result, rerender } = renderHook(
        ({ id }: { id: string | undefined }) => useStripeIntegrationItemSearch(id),
        {
          initialProps: { id: undefined as string | undefined },
          wrapper: createWrapper([buildGetItemsMock({ searchTerm: 'calls' })]),
        },
      )

      rerender({ id: INTEGRATION_ID })

      await act(async () => {
        await result.current.search?.({ variables: { searchTerm: 'calls' } })
      })

      await waitFor(() => expect(result.current.searchResults).toHaveLength(1))
    })
  })

  describe('GIVEN an integrationId', () => {
    it('THEN should expose the matching products and flag the field as searching', async () => {
      const { result } = renderHook(() => useStripeIntegrationItemSearch(INTEGRATION_ID), {
        wrapper: createWrapper([
          buildGetItemsMock({ searchTerm: 'fee' }, [buildProduct('2', 'Platform fee')]),
        ]),
      })

      expect(result.current.isSearching).toBe(false)

      await act(async () => {
        await result.current.search?.({ variables: { searchTerm: 'fee' } })
      })

      await waitFor(() =>
        expect(result.current.searchResults.map(({ label }) => label)).toEqual(['Platform fee']),
      )
      expect(result.current.isSearching).toBe(true)
    })

    it('THEN should flag a search that finds nothing as searching, with no result', async () => {
      const { result } = renderHook(() => useStripeIntegrationItemSearch(INTEGRATION_ID), {
        wrapper: createWrapper([buildGetItemsMock({ searchTerm: 'nothing' }, [])]),
      })

      await act(async () => {
        await result.current.search?.({ variables: { searchTerm: 'nothing' } })
      })

      await waitFor(() => expect(result.current.isSearching).toBe(true))
      expect(result.current.searchResults).toEqual([])
    })

    // Clearing falls back to the list the drawer holds, so no query is run for it: the mock
    // list carries the search only, and a second request would fail the test.
    it('THEN should stop flagging the field once the term is cleared, running no query', async () => {
      const { result } = renderHook(() => useStripeIntegrationItemSearch(INTEGRATION_ID), {
        wrapper: createWrapper([buildGetItemsMock({ searchTerm: 'calls' })]),
      })

      await act(async () => {
        await result.current.search?.({ variables: { searchTerm: 'calls' } })
      })
      await waitFor(() => expect(result.current.isSearching).toBe(true))

      await act(async () => {
        await result.current.search?.()
      })

      await waitFor(() => expect(result.current.isSearching).toBe(false))
      expect(result.current.searchResults).toEqual([])
    })

    it.each([true, false])(
      'THEN should ignore a late response after the search is cleared: %s',
      async (clearSearch) => {
        const { result } = renderHook(() => useStripeIntegrationItemSearch(INTEGRATION_ID), {
          wrapper: createWrapper([
            { ...buildGetItemsMock({ searchTerm: 'calls' }), delay: 100 },
            ...(!clearSearch
              ? [buildGetItemsMock({ searchTerm: 'fee' }, [buildProduct('2', 'Platform fee')])]
              : []),
          ]),
        })

        let pendingSearch: ReturnType<NonNullable<typeof result.current.search>> | undefined

        act(() => {
          pendingSearch = result.current.search?.({ variables: { searchTerm: 'calls' } })
        })
        await act(async () => {
          await result.current.search?.({
            variables: { searchTerm: clearSearch ? undefined : 'fee' },
          })
        })
        await act(async () => {
          await pendingSearch
        })

        expect(result.current.isSearching).toBe(!clearSearch)
        expect(result.current.searchResults.map(({ label }) => label)).toEqual(
          clearSearch ? [] : ['Platform fee'],
        )
      },
    )

    it('THEN should update an active search after a reload', async () => {
      const { result } = renderHook(
        () => ({
          list: useStripeIntegrationItems(INTEGRATION_ID),
          field: useStripeIntegrationItemSearch(INTEGRATION_ID),
        }),
        {
          wrapper: createWrapper([
            buildGetItemsMock({}, [buildProduct('1', 'API calls')]),
            buildGetItemsMock({ searchTerm: 'calls' }, [buildProduct('1', 'API calls')]),
            buildReloadMock([buildProduct('1', 'API calls v2'), buildProduct('3', 'SMS calls')]),
            buildGetItemsMock({}, [
              buildProduct('1', 'API calls v2'),
              buildProduct('3', 'SMS calls'),
            ]),
            buildGetItemsMock({ searchTerm: 'calls' }, [
              buildProduct('1', 'API calls v2'),
              buildProduct('3', 'SMS calls'),
            ]),
          ]),
        },
      )

      await waitFor(() => expect(result.current.list.items).toHaveLength(1))
      await act(async () => {
        await result.current.field.search?.({ variables: { searchTerm: 'calls' } })
      })
      expect(result.current.field.searchResults.map(({ label }) => label)).toEqual(['API calls'])

      act(() => result.current.list.refresh())

      await waitFor(() => expect(result.current.list.items).toHaveLength(2))
      await waitFor(() =>
        expect(result.current.field.searchResults.map(({ label }) => label)).toEqual([
          'API calls v2',
          'SMS calls',
        ]),
      )
    })
  })
})
