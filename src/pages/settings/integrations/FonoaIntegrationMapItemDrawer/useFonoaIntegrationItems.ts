import { gql, LazyQueryExecFunction } from '@apollo/client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { BasicComboBoxData, ComboBoxProps } from '~/components/form'
import {
  GetFonoaIntegrationTaxCodesQuery,
  GetFonoaIntegrationTaxCodesQueryVariables,
  IntegrationItemTypeEnum,
  useGetFonoaIntegrationTaxCodesLazyQuery,
  useGetFonoaIntegrationTaxCodesQuery,
} from '~/generated/graphql'

import { toFonoaOption } from './toFonoaOption'

gql`
  fragment FonoaIntegrationMapItemDrawer on IntegrationItem {
    id
    externalId
    externalName
  }

  query getFonoaIntegrationTaxCodes(
    $integrationId: ID!
    $itemType: IntegrationItemTypeEnum
    $page: Int
    $limit: Int
    $searchTerm: String
  ) {
    integrationItems(
      integrationId: $integrationId
      itemType: $itemType
      page: $page
      limit: $limit
      searchTerm: $searchTerm
    ) {
      collection {
        ...FonoaIntegrationMapItemDrawer
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }
`

const ITEMS_LIMIT = 1000

const NO_SEARCH_RESULTS: BasicComboBoxData[] = []

type UseFonoaIntegrationItemsReturn = {
  items: BasicComboBoxData[]
  isLoading: boolean
}

type UseFonoaIntegrationItemSearchReturn = {
  searchResults: BasicComboBoxData[]
  isSearching: boolean
  isLoading: boolean
  search: ComboBoxProps['searchQuery']
}

const toComboboxData = (data: GetFonoaIntegrationTaxCodesQuery | undefined): BasicComboBoxData[] =>
  (data?.integrationItems?.collection || []).map(toFonoaOption)

// Owned by the drawer: the form wrappers mount with each billing entity tab and would refetch.
// lago-api imports the tax codes when the connection is saved, so there is no refresh.
export const useFonoaIntegrationItems = (
  integrationId: string | undefined,
): UseFonoaIntegrationItemsReturn => {
  const { data, loading } = useGetFonoaIntegrationTaxCodesQuery({
    variables: {
      integrationId: integrationId ?? '',
      itemType: IntegrationItemTypeEnum.Tax,
      limit: ITEMS_LIMIT,
    },
    skip: !integrationId,
  })

  const items = useMemo(() => toComboboxData(data), [data])

  return { items, isLoading: loading && !data }
}

// Owned by each form wrapper: the result of a search belongs to the field that ran it.
export const useFonoaIntegrationItemSearch = (
  integrationId: string | undefined,
): UseFonoaIntegrationItemSearchReturn => {
  const [searchResults, setSearchResults] = useState<BasicComboBoxData[] | undefined>(undefined)
  const [latestSearchTerm, setLatestSearchTerm] = useState<string | undefined>(undefined)

  const [rawSearchItems, { data, loading, variables }] = useGetFonoaIntegrationTaxCodesLazyQuery({
    notifyOnNetworkStatusChange: true,
  })

  // useDebouncedSearch memoises the first `search` it is given: the integration is read from the
  // ref at call time, since a value captured here would never be refreshed.
  const integrationIdRef = useRef(integrationId)

  integrationIdRef.current = integrationId

  useEffect(() => {
    if (
      loading ||
      !data ||
      !latestSearchTerm ||
      variables?.searchTerm !== latestSearchTerm ||
      variables.integrationId !== integrationIdRef.current
    ) {
      return
    }

    setSearchResults(toComboboxData(data))
  }, [data, loading, variables, latestSearchTerm])

  const search = useCallback<
    LazyQueryExecFunction<
      GetFonoaIntegrationTaxCodesQuery,
      GetFonoaIntegrationTaxCodesQueryVariables
    >
  >(
    (options) => {
      const currentIntegrationId = integrationIdRef.current
      const searchTerm = options?.variables?.searchTerm ?? undefined
      const queryVariables = {
        ...options?.variables,
        limit: ITEMS_LIMIT,
        integrationId: currentIntegrationId ?? '',
        itemType: IntegrationItemTypeEnum.Tax,
      }

      setLatestSearchTerm(searchTerm)

      // Clearing the search falls back to the list the drawer already holds: the cache-only
      // read keeps the 1000-item query off the network.
      if (!searchTerm || !currentIntegrationId) {
        setSearchResults(undefined)

        return rawSearchItems({ ...options, variables: queryVariables, fetchPolicy: 'cache-only' })
      }

      return rawSearchItems({ ...options, variables: queryVariables })
    },
    [rawSearchItems],
  )

  return {
    searchResults: searchResults ?? NO_SEARCH_RESULTS,
    isSearching: !!searchResults,
    isLoading: loading,
    search,
  }
}
