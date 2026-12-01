import { InMemoryCache } from '@apollo/client'
import { MockedProvider } from '@apollo/client/testing'
import { act, renderHook, waitFor } from '@testing-library/react'
import React from 'react'

import {
  GetQuickbooksIntegrationItemsDocument,
  MappableTypeEnum,
  MappingTypeEnum,
  TriggerQuickbooksIntegrationAccountsRefetchDocument,
  TriggerQuickbooksIntegrationItemsRefetchDocument,
  TriggerQuickbooksIntegrationTaxCodesRefetchDocument,
} from '~/generated/graphql'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import {
  useQuickbooksIntegrationItems,
  useQuickbooksIntegrationItemSearch,
} from '../useQuickbooksIntegrationItems'

const INTEGRATION_ID = 'integration-123'

const mockAddToast = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (...args: unknown[]) => mockAddToast(...args),
}))

const createWrapper = (mocks: TestMocksType) => {
  return ({ children }: { children: React.ReactNode }) =>
    AllTheProviders({
      children,
      mocks,
      forceTypenames: true,
    })
}

// QuickBooks items and accounts carry no account code.
const buildItem = (id: string, name: string) => ({
  __typename: 'IntegrationItem',
  id,
  externalId: `ext-${id}`,
  externalName: name,
  externalAccountCode: null,
  itemType: 'standard',
  taxRate: null,
})

const buildTaxCode = (id: string, name: string, taxRate: number | null) => ({
  ...buildItem(id, name),
  itemType: 'tax',
  taxRate,
})

const buildGetItemsMock = (
  variables: Record<string, unknown> = {},
  collection: Array<Record<string, unknown>> = [buildItem('1', 'External Item')],
) => ({
  request: {
    query: GetQuickbooksIntegrationItemsDocument,
    variables: {
      limit: 1000,
      integrationId: INTEGRATION_ID,
      itemType: 'standard',
      ...variables,
    },
  },
  result: {
    data: {
      integrationItems: {
        __typename: 'IntegrationItemCollection',
        collection,
        metadata: {
          __typename: 'CollectionMetadata',
          currentPage: 1,
          totalPages: 1,
          totalCount: collection.length,
        },
      },
    },
  },
})

const buildItemsRefetchMock = () => ({
  request: {
    query: TriggerQuickbooksIntegrationItemsRefetchDocument,
    variables: { input: { integrationId: INTEGRATION_ID } },
  },
  result: {
    data: { fetchIntegrationItems: { __typename: 'IntegrationItems', collection: [] } },
  },
})

const buildTaxCodesRefetchMock = () => ({
  request: {
    query: TriggerQuickbooksIntegrationTaxCodesRefetchDocument,
    variables: { input: { integrationId: INTEGRATION_ID } },
  },
  result: {
    data: { fetchIntegrationTaxCodes: { __typename: 'IntegrationItems', collection: [] } },
  },
})

const buildAccountsRefetchMock = () => ({
  request: {
    query: TriggerQuickbooksIntegrationAccountsRefetchDocument,
    variables: { input: { integrationId: INTEGRATION_ID } },
  },
  result: {
    data: { fetchIntegrationAccounts: { __typename: 'IntegrationItems', collection: [] } },
  },
})

describe('useQuickbooksIntegrationItems', () => {
  describe('GIVEN no integrationId', () => {
    describe('WHEN the hook renders', () => {
      it('THEN should not query', () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappableTypeEnum.BillableMetric, undefined),
          { wrapper: createWrapper([]) },
        )

        expect(result.current.items).toEqual([])
      })

      // `search` stays defined whatever the integrationId: useDebouncedSearch memoises the first
      // one it is handed, so a field that mounted before the id arrived would never search again.
      it('THEN should still expose a search, running no query', async () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItemSearch(MappableTypeEnum.BillableMetric, undefined),
          { wrapper: createWrapper([]) },
        )

        expect(result.current.search).toBeDefined()

        await act(async () => {
          await result.current.search?.({ variables: { searchTerm: 'another' } })
        })

        expect(result.current.searchResults).toEqual([])
      })

      it('THEN should run the query once the integrationId arrives', async () => {
        const { result, rerender } = renderHook(
          ({ id }: { id: string | undefined }) =>
            useQuickbooksIntegrationItemSearch(MappableTypeEnum.BillableMetric, id),
          {
            initialProps: { id: undefined as string | undefined },
            wrapper: createWrapper([
              buildGetItemsMock({ searchTerm: 'another' }, [buildItem('2', 'Another Item')]),
            ]),
          },
        )

        rerender({ id: INTEGRATION_ID })

        await act(async () => {
          await result.current.search?.({ variables: { searchTerm: 'another' } })
        })

        await waitFor(() => expect(result.current.searchResults).toHaveLength(1))
      })
    })
  })

  describe('GIVEN an integrationId', () => {
    describe('WHEN the hook mounts', () => {
      it('THEN should load the unfiltered list on its own', async () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappableTypeEnum.BillableMetric, INTEGRATION_ID),
          { wrapper: createWrapper([buildGetItemsMock()]) },
        )

        await waitFor(() => {
          expect(result.current.items).toEqual([
            {
              label: 'External Item',
              description: 'ext-1',
              value: stringifyOptionValue({
                externalId: 'ext-1',
                externalName: 'External Item',
                externalAccountCode: '',
              }),
            },
          ])
        })
      })

      // A reopened drawer finds the catalog cached and cache-and-network revalidates it, so
      // `loading` alone would spin over the list the field is already showing.
      it('THEN should not report loading while a cached catalog is revalidating', async () => {
        const cache = new InMemoryCache()

        cache.writeQuery({
          query: GetQuickbooksIntegrationItemsDocument,
          variables: { integrationId: INTEGRATION_ID, itemType: 'standard', limit: 1000 },
          data: buildGetItemsMock().result.data,
        })

        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappableTypeEnum.BillableMetric, INTEGRATION_ID),
          {
            wrapper: ({ children }: { children: React.ReactNode }) =>
              React.createElement(
                MockedProvider,
                {
                  mocks: [buildGetItemsMock()],
                  addTypename: true,
                  cache,
                  defaultOptions: {
                    watchQuery: {
                      fetchPolicy: 'cache-and-network',
                      nextFetchPolicy: 'cache-first',
                      errorPolicy: 'all',
                    },
                  },
                },
                children,
              ),
          },
        )

        expect(result.current.items).toHaveLength(1)
        expect(result.current.isLoading).toBe(false)
      })

      it('THEN should request the account item type in an account context', async () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappingTypeEnum.Account, INTEGRATION_ID),
          { wrapper: createWrapper([buildGetItemsMock({ itemType: 'account' })]) },
        )

        await waitFor(() => {
          expect(result.current.items).toHaveLength(1)
        })
      })
    })

    describe('WHEN a search runs', () => {
      it.each([true, false])(
        'THEN should ignore a late response after the search is cleared: %s',
        async (clearSearch) => {
          const { result } = renderHook(
            () =>
              useQuickbooksIntegrationItemSearch(MappableTypeEnum.BillableMetric, INTEGRATION_ID),
            {
              wrapper: createWrapper([
                {
                  ...buildGetItemsMock({ searchTerm: 'another' }, [buildItem('2', 'Another Item')]),
                  delay: 100,
                },
                ...(!clearSearch
                  ? [buildGetItemsMock({ searchTerm: 'support' }, [buildItem('3', 'Support')])]
                  : []),
              ]),
            },
          )

          let pendingSearch: ReturnType<NonNullable<typeof result.current.search>> | undefined

          act(() => {
            pendingSearch = result.current.search?.({ variables: { searchTerm: 'another' } })
          })
          await act(async () => {
            await result.current.search?.({
              variables: { searchTerm: clearSearch ? undefined : 'support' },
            })
          })
          await act(async () => {
            await pendingSearch
          })

          expect(result.current.isSearching).toBe(!clearSearch)
          expect(result.current.searchResults.map(({ label }) => label)).toEqual(
            clearSearch ? [] : ['Support'],
          )
        },
      )

      it('THEN should expose the results and flag the field as searching', async () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItemSearch(MappableTypeEnum.BillableMetric, INTEGRATION_ID),
          {
            wrapper: createWrapper([
              buildGetItemsMock({ searchTerm: 'another' }, [buildItem('2', 'Another Item')]),
            ]),
          },
        )

        expect(result.current.isSearching).toBe(false)

        await act(async () => {
          await result.current.search?.({ variables: { searchTerm: 'another' } })
        })

        await waitFor(() => expect(result.current.searchResults).toHaveLength(1))
        expect(result.current.isSearching).toBe(true)
      })

      // Clearing falls back to the catalog the drawer holds, so no query is run for it: the mock
      // list carries the search only, and a second request would fail the test.
      it('THEN should stop flagging the field once the term is cleared, running no query', async () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItemSearch(MappableTypeEnum.BillableMetric, INTEGRATION_ID),
          {
            wrapper: createWrapper([
              buildGetItemsMock({ searchTerm: 'another' }, [buildItem('2', 'Another Item')]),
            ]),
          },
        )

        await act(async () => {
          await result.current.search?.({ variables: { searchTerm: 'another' } })
        })
        await waitFor(() => expect(result.current.isSearching).toBe(true))

        await act(async () => {
          await result.current.search?.()
        })

        await waitFor(() => expect(result.current.isSearching).toBe(false))
      })
    })

    describe('WHEN refresh is called', () => {
      it('THEN should not start a second fetch while one is running', async () => {
        const refetchResult = jest.fn(() => buildItemsRefetchMock().result)
        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappableTypeEnum.BillableMetric, INTEGRATION_ID),
          {
            wrapper: createWrapper([
              buildGetItemsMock({ itemType: 'standard' }, [buildItem('1', 'Item')]),
              { ...buildItemsRefetchMock(), newData: refetchResult, maxUsageCount: 2 },
              buildGetItemsMock({ itemType: 'standard' }, [buildItem('1', 'Item')]),
            ]),
          },
        )

        await waitFor(() => expect(result.current.items).toHaveLength(1))

        act(() => {
          result.current.refresh()
          result.current.refresh()
        })

        await waitFor(() => expect(result.current.isLoading).toBe(false))
        expect(refetchResult).toHaveBeenCalledTimes(1)
      })

      it.each([
        [MappableTypeEnum.BillableMetric, 'standard', buildItemsRefetchMock],
        [MappingTypeEnum.Account, 'account', buildAccountsRefetchMock],
      ] as const)(
        'THEN should update an active search after refreshing %s',
        async (formType, itemType, buildRefreshMock) => {
          const oldItem = buildItem('2', 'Another Item')
          const updatedItem = buildItem('2', 'Another Updated Item')
          const addedItem = buildItem('3', 'Another Added Item')
          const { result } = renderHook(
            () => ({
              catalog: useQuickbooksIntegrationItems(formType, INTEGRATION_ID),
              field: useQuickbooksIntegrationItemSearch(formType, INTEGRATION_ID),
            }),
            {
              wrapper: createWrapper([
                buildGetItemsMock({ itemType }, [oldItem]),
                buildGetItemsMock({ itemType, searchTerm: 'another' }, [oldItem]),
                buildRefreshMock(),
                buildGetItemsMock({ itemType }, [updatedItem, addedItem]),
                buildGetItemsMock({ itemType, searchTerm: 'another' }, [updatedItem, addedItem]),
              ]),
            },
          )

          await waitFor(() => expect(result.current.catalog.items).toHaveLength(1))
          await act(async () => {
            await result.current.field.search?.({ variables: { searchTerm: 'another' } })
          })
          expect(result.current.field.searchResults.map(({ label }) => label)).toEqual([
            'Another Item',
          ])

          act(() => result.current.catalog.refresh())

          await waitFor(() => expect(result.current.catalog.items).toHaveLength(2))
          await waitFor(() =>
            expect(result.current.field.searchResults.map(({ label }) => label)).toEqual([
              'Another Updated Item',
              'Another Added Item',
            ]),
          )
        },
      )

      it('THEN should trigger the item refetch outside of an account context', async () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappableTypeEnum.BillableMetric, INTEGRATION_ID),
          { wrapper: createWrapper([buildGetItemsMock(), buildItemsRefetchMock()]) },
        )

        await waitFor(() => expect(result.current.isLoading).toBe(false))

        act(() => {
          result.current.refresh()
        })

        await waitFor(() => expect(result.current.isLoading).toBe(true))
        await waitFor(() => expect(result.current.isLoading).toBe(false))
      })

      it('THEN should show an error toast when the refetch fails on the network', async () => {
        mockAddToast.mockClear()

        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappableTypeEnum.BillableMetric, INTEGRATION_ID),
          {
            wrapper: createWrapper([
              buildGetItemsMock(),
              { request: buildItemsRefetchMock().request, error: new Error('Network error') },
            ]),
          },
        )

        await waitFor(() => expect(result.current.isLoading).toBe(false))

        act(() => {
          result.current.refresh()
        })

        await waitFor(() =>
          expect(mockAddToast).toHaveBeenCalledWith(
            expect.objectContaining({ severity: 'danger' }),
          ),
        )
      })

      it('THEN should trigger the account refetch in an account context', async () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappingTypeEnum.Account, INTEGRATION_ID),
          {
            wrapper: createWrapper([
              buildGetItemsMock({ itemType: 'account' }),
              buildAccountsRefetchMock(),
            ]),
          },
        )

        await waitFor(() => expect(result.current.isLoading).toBe(false))

        act(() => {
          result.current.refresh()
        })

        await waitFor(() => expect(result.current.isLoading).toBe(true))
        await waitFor(() => expect(result.current.isLoading).toBe(false))
      })
    })
  })

  describe('GIVEN a tax mapping', () => {
    describe('WHEN the hook mounts', () => {
      // A code can get a rate in QuickBooks after the last sync: the drawer syncs on open.
      it('THEN should sync the tax codes once and list them with their rate', async () => {
        const syncResult = jest.fn(() => buildTaxCodesRefetchMock().result)
        const taxCodes = [
          buildTaxCode('1', 'Lago Tax', 0),
          buildTaxCode('2', 'VAT', 8.5),
          buildTaxCode('3', 'Exempt', null),
        ]

        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappingTypeEnum.Tax, INTEGRATION_ID),
          {
            wrapper: createWrapper([
              buildGetItemsMock({ itemType: 'tax' }, taxCodes),
              { ...buildTaxCodesRefetchMock(), newData: syncResult, maxUsageCount: 2 },
              buildGetItemsMock({ itemType: 'tax' }, taxCodes),
            ]),
          },
        )

        await waitFor(() => expect(result.current.items).toHaveLength(3))
        await waitFor(() => expect(result.current.isLoading).toBe(false))

        expect(syncResult).toHaveBeenCalledTimes(1)
        expect(
          result.current.items.map(({ label, description, disabled }) => ({
            label,
            description,
            disabled,
          })),
        ).toEqual([
          { label: 'Lago Tax', description: '0% rate', disabled: false },
          { label: 'VAT', description: '8.5% rate', disabled: true },
          { label: 'Exempt', description: 'No rate', disabled: true },
        ])
      })
    })
  })

  describe('GIVEN an item mapping', () => {
    describe('WHEN the hook mounts', () => {
      // The mock list holds no tax code sync: one would fail the test.
      it('THEN should not sync the tax codes', async () => {
        const { result } = renderHook(
          () => useQuickbooksIntegrationItems(MappingTypeEnum.FallbackItem, INTEGRATION_ID),
          { wrapper: createWrapper([buildGetItemsMock()]) },
        )

        await waitFor(() => expect(result.current.items).toHaveLength(1))
        expect(result.current.isLoading).toBe(false)
      })
    })
  })
})
