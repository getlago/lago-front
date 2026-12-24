import { act, renderHook, waitFor } from '@testing-library/react'
import React from 'react'

import { GetFonoaIntegrationTaxCodesDocument } from '~/generated/graphql'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import {
  useFonoaIntegrationItems,
  useFonoaIntegrationItemSearch,
} from '../useFonoaIntegrationItems'

const INTEGRATION_ID = 'integration-123'

const createWrapper = (mocks: TestMocksType) => {
  return ({ children }: { children: React.ReactNode }) =>
    AllTheProviders({
      children,
      mocks,
      forceTypenames: true,
    })
}

const buildTaxCode = (id: string, name: string | null) => ({
  __typename: 'IntegrationItem',
  id,
  externalId: `TC-${id}`,
  externalName: name,
})

const buildGetTaxCodesMock = (
  variables: Record<string, unknown> = {},
  collection: Array<Record<string, unknown>> = [buildTaxCode('1', 'Standard rate')],
) => ({
  request: {
    query: GetFonoaIntegrationTaxCodesDocument,
    variables: {
      limit: 1000,
      integrationId: INTEGRATION_ID,
      itemType: 'tax',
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

describe('useFonoaIntegrationItems', () => {
  describe('GIVEN no integrationId', () => {
    describe('WHEN the hook renders', () => {
      it('THEN should not query', () => {
        const { result } = renderHook(() => useFonoaIntegrationItems(undefined), {
          wrapper: createWrapper([]),
        })

        expect(result.current.items).toEqual([])
      })

      it('THEN should still expose a search, running no query', async () => {
        const { result } = renderHook(() => useFonoaIntegrationItemSearch(undefined), {
          wrapper: createWrapper([]),
        })

        expect(result.current.search).toBeDefined()

        await act(async () => {
          await result.current.search?.({ variables: { searchTerm: 'reduced' } })
        })

        expect(result.current.searchResults).toEqual([])
      })
    })
  })

  describe('GIVEN an integrationId', () => {
    describe('WHEN the hook mounts', () => {
      it('THEN should list the imported tax codes', async () => {
        const { result } = renderHook(() => useFonoaIntegrationItems(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetTaxCodesMock({}, [buildTaxCode('1', 'Standard rate'), buildTaxCode('2', null)]),
          ]),
        })

        await waitFor(() => {
          expect(result.current.items).toEqual([
            {
              label: 'Standard rate',
              description: 'TC-1',
              value: stringifyOptionValue({
                externalId: 'TC-1',
                externalName: 'Standard rate',
                externalAccountCode: '',
              }),
            },
            {
              label: 'TC-2',
              description: 'TC-2',
              value: stringifyOptionValue({
                externalId: 'TC-2',
                externalName: '',
                externalAccountCode: '',
              }),
            },
          ])
        })
        expect(result.current.isLoading).toBe(false)
      })
    })

    describe('WHEN a search runs', () => {
      it('THEN should expose the results and flag the field as searching', async () => {
        const { result } = renderHook(() => useFonoaIntegrationItemSearch(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetTaxCodesMock({ searchTerm: 'reduced' }, [buildTaxCode('3', 'Reduced rate')]),
          ]),
        })

        expect(result.current.isSearching).toBe(false)

        await act(async () => {
          await result.current.search?.({ variables: { searchTerm: 'reduced' } })
        })

        await waitFor(() => expect(result.current.searchResults).toHaveLength(1))
        expect(result.current.isSearching).toBe(true)
        expect(result.current.searchResults[0].label).toBe('Reduced rate')
      })

      // Clearing falls back to the list the drawer holds: the mock list carries the search only,
      // and a second request would fail the test.
      it('THEN should stop flagging the field once the term is cleared, running no query', async () => {
        const { result } = renderHook(() => useFonoaIntegrationItemSearch(INTEGRATION_ID), {
          wrapper: createWrapper([
            buildGetTaxCodesMock({ searchTerm: 'reduced' }, [buildTaxCode('3', 'Reduced rate')]),
          ]),
        })

        await act(async () => {
          await result.current.search?.({ variables: { searchTerm: 'reduced' } })
        })
        await waitFor(() => expect(result.current.isSearching).toBe(true))

        await act(async () => {
          await result.current.search?.()
        })

        await waitFor(() => expect(result.current.isSearching).toBe(false))
      })
    })
  })
})
