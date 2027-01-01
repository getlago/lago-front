import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable } from '@apollo/client'
import { act, renderHook, waitFor } from '@testing-library/react'
import React from 'react'

import {
  MappableTypeEnum,
  MappingTypeEnum,
  useGetStripeIntegrationCollectionMappingsQuery,
} from '~/generated/graphql'

import { useStripeIntegrationMappingCRUD } from '../useStripeIntegrationMappingCRUD'

const INTEGRATION_ID = 'invoicing-integration-1'
const LIST_QUERY = 'getStripeIntegrationCollectionMappings'

const MUTATION_RESULTS: Record<string, Record<string, unknown>> = {
  createStripeIntegrationCollectionMapping: {
    createIntegrationCollectionMapping: { __typename: 'CollectionMapping', id: 'mapping-1' },
  },
  updateStripeIntegrationCollectionMapping: {
    updateIntegrationCollectionMapping: { __typename: 'CollectionMapping', id: 'mapping-1' },
  },
  deleteStripeIntegrationCollectionMapping: {
    destroyIntegrationCollectionMapping: {
      __typename: 'DestroyIntegrationCollectionMappingPayload',
      id: 'mapping-1',
    },
  },
  createStripeIntegrationMapping: {
    createIntegrationMapping: { __typename: 'Mapping', id: 'mapping-2' },
  },
  updateStripeIntegrationMapping: {
    updateIntegrationMapping: { __typename: 'Mapping', id: 'mapping-2' },
  },
  deleteStripeIntegrationMapping: {
    destroyIntegrationMapping: { __typename: 'DestroyIntegrationMappingPayload', id: 'mapping-2' },
  },
}

// The hook is mounted next to the default list's query, as on the Mapping tab: a refetch by name
// only reaches a query that is on screen.
const renderCRUD = () => {
  const executedOperations = jest.fn()

  const client = new ApolloClient({
    link: new ApolloLink((operation) => {
      executedOperations(operation.operationName, operation.variables)

      return new Observable((observer) => {
        observer.next({
          data: MUTATION_RESULTS[operation.operationName] ?? {
            integrationCollectionMappings: {
              __typename: 'CollectionMappingCollection',
              collection: [],
            },
          },
        })
        observer.complete()
      })
    }),
    cache: new InMemoryCache(),
  })

  const { result } = renderHook(
    () => {
      useGetStripeIntegrationCollectionMappingsQuery({
        variables: { integrationId: INTEGRATION_ID },
      })

      return useStripeIntegrationMappingCRUD()
    },
    {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <ApolloProvider client={client}>{children}</ApolloProvider>
      ),
    },
  )

  const callsTo = (operationName: string) =>
    executedOperations.mock.calls.filter(([name]) => name === operationName)

  return { result, callsTo }
}

const collectionInput = {
  integrationId: INTEGRATION_ID,
  mappingType: MappingTypeEnum.PrepaidCredit,
  externalId: 'prod_credits',
  externalName: 'Lago credits',
}

const productInput = {
  integrationId: INTEGRATION_ID,
  mappableType: MappableTypeEnum.Product,
  mappableId: 'product-1',
  externalId: 'prod_api',
  externalName: 'API calls',
}

describe('useStripeIntegrationMappingCRUD', () => {
  describe('GIVEN the prepaid credits mapping', () => {
    it('WHEN it is created THEN sends the input and reads the default list again', async () => {
      const { result, callsTo } = renderCRUD()

      await waitFor(() => expect(callsTo(LIST_QUERY)).toHaveLength(1))
      await act(async () => {
        await result.current.createCollectionMapping({ variables: { input: collectionInput } })
      })

      expect(callsTo('createStripeIntegrationCollectionMapping')).toEqual([
        ['createStripeIntegrationCollectionMapping', { input: collectionInput }],
      ])
      await waitFor(() => expect(callsTo(LIST_QUERY)).toHaveLength(2))
    })

    it('WHEN it is changed THEN sends the input and reads the default list again', async () => {
      const { result, callsTo } = renderCRUD()
      const input = { id: 'mapping-1', ...collectionInput }

      await waitFor(() => expect(callsTo(LIST_QUERY)).toHaveLength(1))
      await act(async () => {
        await result.current.updateCollectionMapping({ variables: { input } })
      })

      expect(callsTo('updateStripeIntegrationCollectionMapping')).toEqual([
        ['updateStripeIntegrationCollectionMapping', { input }],
      ])
      await waitFor(() => expect(callsTo(LIST_QUERY)).toHaveLength(2))
    })

    it('WHEN it is removed THEN sends its id and reads the default list again', async () => {
      const { result, callsTo } = renderCRUD()

      await waitFor(() => expect(callsTo(LIST_QUERY)).toHaveLength(1))
      await act(async () => {
        await result.current.deleteCollectionMapping({
          variables: { input: { id: 'mapping-1' } },
        })
      })

      expect(callsTo('deleteStripeIntegrationCollectionMapping')).toEqual([
        ['deleteStripeIntegrationCollectionMapping', { input: { id: 'mapping-1' } }],
      ])
      await waitFor(() => expect(callsTo(LIST_QUERY)).toHaveLength(2))
    })
  })

  describe('GIVEN the mapping of a product', () => {
    it('THEN sends each change, leaving the default list as it is', async () => {
      const { result, callsTo } = renderCRUD()

      await waitFor(() => expect(callsTo(LIST_QUERY)).toHaveLength(1))
      await act(async () => {
        await result.current.createMapping({ variables: { input: productInput } })
        await result.current.updateMapping({
          variables: { input: { id: 'mapping-2', ...productInput } },
        })
        await result.current.deleteMapping({ variables: { input: { id: 'mapping-2' } } })
      })

      expect(callsTo('createStripeIntegrationMapping')).toEqual([
        ['createStripeIntegrationMapping', { input: productInput }],
      ])
      expect(callsTo('updateStripeIntegrationMapping')).toEqual([
        ['updateStripeIntegrationMapping', { input: { id: 'mapping-2', ...productInput } }],
      ])
      expect(callsTo('deleteStripeIntegrationMapping')).toEqual([
        ['deleteStripeIntegrationMapping', { input: { id: 'mapping-2' } }],
      ])
      expect(callsTo(LIST_QUERY)).toHaveLength(1)
    })
  })
})
