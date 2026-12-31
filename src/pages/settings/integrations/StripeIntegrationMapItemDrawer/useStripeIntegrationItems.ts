import { gql, LazyQueryExecFunction } from '@apollo/client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { BasicComboBoxData, ComboBoxProps } from '~/components/form'
import { PspErrorCode } from '~/core/apolloClient'
import {
  GetStripeIntegrationItemsQuery,
  GetStripeIntegrationItemsQueryVariables,
  IntegrationItemTypeEnum,
  useGetStripeIntegrationItemsLazyQuery,
  useGetStripeIntegrationItemsQuery,
  useTriggerStripeIntegrationItemsRefetchMutation,
} from '~/generated/graphql'

import { toStripeOption } from './toStripeOption'

gql`
  fragment StripeIntegrationMapItemDrawer on IntegrationItem {
    id
    externalId
    externalName
  }

  query getStripeIntegrationItems(
    $integrationId: ID!
    $itemType: IntegrationItemTypeEnum
    $limit: Int
    $searchTerm: String
  ) {
    integrationItems(
      integrationId: $integrationId
      itemType: $itemType
      limit: $limit
      searchTerm: $searchTerm
    ) {
      collection {
        ...StripeIntegrationMapItemDrawer
      }
    }
  }

  mutation triggerStripeIntegrationItemsRefetch($input: FetchIntegrationItemsInput!) {
    fetchIntegrationItems(input: $input) {
      collection {
        ...StripeIntegrationMapItemDrawer
      }
    }
  }
`

const ITEMS_LIMIT = 1000

const NO_SEARCH_RESULTS: BasicComboBoxData[] = []

// What the last reload told about the Stripe account, when it did not bring products.
export type StripeProductsReloadOutcome = 'failed' | 'noProduct'

export type UseStripeIntegrationItemsReturn = {
  items: BasicComboBoxData[]
  isLoading: boolean
  reloadOutcome: StripeProductsReloadOutcome | undefined
  refresh: () => void
}

export type UseStripeIntegrationItemSearchReturn = {
  searchResults: BasicComboBoxData[]
  isSearching: boolean
  isLoading: boolean
  search: ComboBoxProps['searchQuery']
}

const toComboboxData = (data: GetStripeIntegrationItemsQuery | undefined): BasicComboBoxData[] =>
  (data?.integrationItems?.collection || []).map((item) => toStripeOption(item))

// Owned by the drawer and fetched once, so the list is not read again each time the field mounts.
export const useStripeIntegrationItems = (
  integrationId: string | undefined,
): UseStripeIntegrationItemsReturn => {
  const [reloadOutcome, setReloadOutcome] = useState<StripeProductsReloadOutcome | undefined>()

  const { data, loading: itemsFetchLoading } = useGetStripeIntegrationItemsQuery({
    variables: {
      integrationId: integrationId ?? '',
      itemType: IntegrationItemTypeEnum.Standard,
      limit: ITEMS_LIMIT,
    },
    skip: !integrationId,
  })

  const [triggerItemRefetch, { loading: refetchItemsLoading }] =
    useTriggerStripeIntegrationItemsRefetchMutation({
      ...(integrationId && {
        variables: { input: { integrationId } },
      }),
      // The field says that Stripe refused the key or did not answer, so that error raises no
      // toast. Any other failure keeps the generic one.
      context: { silentErrorCodes: [PspErrorCode.ThirdPartyError] },
      refetchQueries: ['getStripeIntegrationItems'],
    })

  const items = useMemo(() => toComboboxData(data), [data])

  // One reload at a time: each one reads every active product of the account from Stripe again.
  const isRefreshingRef = useRef(false)

  const refresh = useCallback((): void => {
    if (isRefreshingRef.current) return

    isRefreshingRef.current = true

    void triggerItemRefetch()
      .then(({ data: reloaded }) => {
        const products = reloaded?.fetchIntegrationItems?.collection

        // The app's mutations resolve on a GraphQL error (`errorPolicy: 'all'`), with no data:
        // only a network failure rejects.
        if (!products) {
          setReloadOutcome('failed')
        } else {
          setReloadOutcome(products.length > 0 ? undefined : 'noProduct')
        }
      })
      .catch(() => {
        setReloadOutcome('failed')
      })
      .finally(() => {
        isRefreshingRef.current = false
      })
  }, [triggerItemRefetch])

  return {
    items,
    // Gated on the first load: under cache-and-network a reopened drawer revalidates a cached
    // list, and `loading` alone would spin over the products the field is already showing.
    isLoading: (itemsFetchLoading && !data) || refetchItemsLoading,
    reloadOutcome,
    refresh,
  }
}

// Owned by the field: the result of a search belongs to the field that ran it, and dies with it.
export const useStripeIntegrationItemSearch = (
  integrationId: string | undefined,
): UseStripeIntegrationItemSearchReturn => {
  const [searchResults, setSearchResults] = useState<BasicComboBoxData[] | undefined>(undefined)
  const [latestSearchTerm, setLatestSearchTerm] = useState<string | undefined>(undefined)

  const [rawSearchItems, { data, loading, variables }] = useGetStripeIntegrationItemsLazyQuery({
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
    LazyQueryExecFunction<GetStripeIntegrationItemsQuery, GetStripeIntegrationItemsQueryVariables>
  >(
    (options) => {
      const currentIntegrationId = integrationIdRef.current
      const searchTerm = options?.variables?.searchTerm ?? undefined
      const queryVariables = {
        ...options?.variables,
        limit: ITEMS_LIMIT,
        integrationId: currentIntegrationId ?? '',
        itemType: IntegrationItemTypeEnum.Standard,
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
