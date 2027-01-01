import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable } from '@apollo/client'
import { act, renderHook, waitFor } from '@testing-library/react'
import React from 'react'

import {
  GetProductsForStripeItemsListDocument,
  GetProductsForStripeItemsListQuery,
  MappableTypeEnum,
  MappingTypeEnum,
  useGetProductsForStripeItemsListQuery,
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
    createIntegrationMapping: {
      __typename: 'Mapping',
      id: 'mapping-2',
      externalId: 'prod_api',
      externalName: 'API calls',
    },
  },
  updateStripeIntegrationMapping: {
    updateIntegrationMapping: { __typename: 'Mapping', id: 'mapping-2' },
  },
  deleteStripeIntegrationMapping: {
    destroyIntegrationMapping: { __typename: 'DestroyIntegrationMappingPayload', id: 'mapping-2' },
  },
}

const PRODUCTS_QUERY = 'getProductsForStripeItemsList'
const PRODUCTS_VARIABLES = { integrationId: INTEGRATION_ID, limit: 20 }

const product = (
  id: string,
  mappings: Array<{ id: string; externalId: string; externalName: string }>,
) => ({
  __typename: 'Product' as const,
  id,
  name: id,
  code: id,
  integrationMappings: mappings.map((mapping) => ({
    __typename: 'Mapping' as const,
    ...mapping,
    externalAccountCode: null,
    mappableType: MappableTypeEnum.Product,
    billingEntityId: null,
  })),
})

// The products list as the Mapping tab holds it once loaded.
const productsList = (
  collection: Array<ReturnType<typeof product>>,
): GetProductsForStripeItemsListQuery => ({
  __typename: 'Query',
  products: {
    __typename: 'ProductCollection',
    metadata: {
      __typename: 'CollectionMetadata',
      currentPage: 1,
      totalPages: 1,
      totalCount: collection.length,
    },
    collection,
  },
})

// The hook is mounted next to the queries of both lists, as on the Mapping tab: a refetch by name
// only reaches a query that is on screen.
const renderCRUD = (loadedProducts?: GetProductsForStripeItemsListQuery) => {
  const executedOperations = jest.fn()

  const client = new ApolloClient({
    link: new ApolloLink((operation) => {
      executedOperations(operation.operationName, operation.variables)

      return new Observable((observer) => {
        observer.next({
          data:
            MUTATION_RESULTS[operation.operationName] ??
            (operation.operationName === PRODUCTS_QUERY
              ? productsList([])
              : {
                  integrationCollectionMappings: {
                    __typename: 'CollectionMappingCollection',
                    collection: [],
                  },
                }),
        })
        observer.complete()
      })
    }),
    cache: new InMemoryCache(),
  })

  if (loadedProducts) {
    client.writeQuery({
      query: GetProductsForStripeItemsListDocument,
      variables: PRODUCTS_VARIABLES,
      data: loadedProducts,
    })
  }

  const readMappings = () =>
    client
      .readQuery<GetProductsForStripeItemsListQuery>({
        query: GetProductsForStripeItemsListDocument,
        variables: PRODUCTS_VARIABLES,
      })
      ?.products.collection.map(({ id, integrationMappings }) => ({
        id,
        mappings: (integrationMappings ?? []).map(
          ({ id: mappingId, externalId, externalName }) => ({
            id: mappingId,
            externalId,
            externalName,
          }),
        ),
      }))

  const { result } = renderHook(
    () => {
      useGetStripeIntegrationCollectionMappingsQuery({
        variables: { integrationId: INTEGRATION_ID },
      })
      useGetProductsForStripeItemsListQuery({
        variables: PRODUCTS_VARIABLES,
        skip: !loadedProducts,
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

  return { result, callsTo, readMappings }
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
    const MAPPED = { id: 'mapping-2', externalId: 'prod_old', externalName: 'Old product' }

    it('WHEN it is created THEN sends the input and adds the mapping to that product only', async () => {
      const { result, callsTo, readMappings } = renderCRUD(
        productsList([product('product-1', []), product('product-2', [])]),
      )

      await act(async () => {
        await result.current.createMapping({ variables: { input: productInput } })
      })

      expect(callsTo('createStripeIntegrationMapping')).toEqual([
        ['createStripeIntegrationMapping', { input: productInput }],
      ])
      expect(readMappings()).toEqual([
        {
          id: 'product-1',
          mappings: [{ id: 'mapping-2', externalId: 'prod_api', externalName: 'API calls' }],
        },
        { id: 'product-2', mappings: [] },
      ])
    })

    it('WHEN it is changed THEN sends the input and shows the new Stripe product', async () => {
      const { result, callsTo, readMappings } = renderCRUD(
        productsList([product('product-1', [MAPPED])]),
      )
      const input = { id: 'mapping-2', ...productInput }

      await act(async () => {
        await result.current.updateMapping({ variables: { input } })
      })

      expect(callsTo('updateStripeIntegrationMapping')).toEqual([
        ['updateStripeIntegrationMapping', { input }],
      ])
      expect(readMappings()).toEqual([
        {
          id: 'product-1',
          mappings: [{ id: 'mapping-2', externalId: 'prod_api', externalName: 'API calls' }],
        },
      ])
    })

    it('WHEN it is removed THEN sends its id and takes it off its product only', async () => {
      const OTHER = { id: 'mapping-3', externalId: 'prod_fee', externalName: 'Platform fee' }
      const { result, callsTo, readMappings } = renderCRUD(
        productsList([product('product-1', [MAPPED]), product('product-2', [OTHER])]),
      )

      await act(async () => {
        await result.current.deleteMapping({ variables: { input: { id: 'mapping-2' } } })
      })

      expect(callsTo('deleteStripeIntegrationMapping')).toEqual([
        ['deleteStripeIntegrationMapping', { input: { id: 'mapping-2' } }],
      ])
      expect(readMappings()).toEqual([
        { id: 'product-1', mappings: [] },
        { id: 'product-2', mappings: [OTHER] },
      ])
    })

    // Reading a paginated list again would send a scrolled list back to its first page.
    it('THEN reads neither list again', async () => {
      const { result, callsTo } = renderCRUD(productsList([product('product-1', [])]))

      await waitFor(() => expect(callsTo(LIST_QUERY)).toHaveLength(1))
      await act(async () => {
        await result.current.createMapping({ variables: { input: productInput } })
        await result.current.updateMapping({
          variables: { input: { id: 'mapping-2', ...productInput } },
        })
        await result.current.deleteMapping({ variables: { input: { id: 'mapping-2' } } })
      })

      expect(callsTo(LIST_QUERY)).toHaveLength(1)
      expect(callsTo(PRODUCTS_QUERY)).toHaveLength(0)
    })

    it('WHEN the products list was never loaded THEN each change still goes through', async () => {
      const { result, callsTo } = renderCRUD()

      await act(async () => {
        await result.current.createMapping({ variables: { input: productInput } })
        await result.current.deleteMapping({ variables: { input: { id: 'mapping-2' } } })
      })

      expect(callsTo('createStripeIntegrationMapping')).toHaveLength(1)
      expect(callsTo('deleteStripeIntegrationMapping')).toHaveLength(1)
    })
  })
})
