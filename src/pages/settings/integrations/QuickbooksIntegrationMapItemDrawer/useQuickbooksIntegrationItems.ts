import { gql, LazyQueryExecFunction } from '@apollo/client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { BasicComboBoxData, ComboBoxProps } from '~/components/form'
import { addToast } from '~/core/apolloClient'
import {
  GetQuickbooksIntegrationItemsQuery,
  GetQuickbooksIntegrationItemsQueryVariables,
  IntegrationItemTypeEnum,
  MappableTypeEnum,
  MappingTypeEnum,
  useGetQuickbooksIntegrationItemsLazyQuery,
  useGetQuickbooksIntegrationItemsQuery,
  useTriggerQuickbooksIntegrationAccountsRefetchMutation,
  useTriggerQuickbooksIntegrationItemsRefetchMutation,
  useTriggerQuickbooksIntegrationTaxCodesRefetchMutation,
} from '~/generated/graphql'
import { TranslateFunc, useInternationalization } from '~/hooks/core/useInternationalization'

import { toQuickbooksOption } from './toQuickbooksOption'

gql`
  fragment QuickbooksIntegrationMapItemDrawer on IntegrationItem {
    id
    externalId
    externalName
    externalAccountCode
    itemType
    taxRate
  }

  # Item fetch
  query getQuickbooksIntegrationItems(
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
        ...QuickbooksIntegrationMapItemDrawer
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }

  mutation triggerQuickbooksIntegrationAccountsRefetch($input: FetchIntegrationAccountsInput!) {
    fetchIntegrationAccounts(input: $input) {
      collection {
        ...QuickbooksIntegrationMapItemDrawer
      }
    }
  }

  mutation triggerQuickbooksIntegrationItemsRefetch($input: FetchIntegrationItemsInput!) {
    fetchIntegrationItems(input: $input) {
      collection {
        ...QuickbooksIntegrationMapItemDrawer
      }
    }
  }

  mutation triggerQuickbooksIntegrationTaxCodesRefetch($input: FetchIntegrationTaxCodesInput!) {
    fetchIntegrationTaxCodes(input: $input) {
      collection {
        ...QuickbooksIntegrationMapItemDrawer
      }
    }
  }
`

const ITEMS_LIMIT = 1000

const NO_SEARCH_RESULTS: BasicComboBoxData[] = []

type QuickbooksFormType = MappableTypeEnum | MappingTypeEnum | undefined

export type UseQuickbooksIntegrationItemsReturn = {
  items: BasicComboBoxData[]
  isLoading: boolean
  refresh: () => void
}

export type UseQuickbooksIntegrationItemSearchReturn = {
  searchResults: BasicComboBoxData[]
  isSearching: boolean
  isLoading: boolean
  search: ComboBoxProps['searchQuery']
}

const getItemType = (formType: QuickbooksFormType): IntegrationItemTypeEnum => {
  if (formType === MappingTypeEnum.Account) return IntegrationItemTypeEnum.Account
  if (formType === MappingTypeEnum.Tax) return IntegrationItemTypeEnum.Tax

  return IntegrationItemTypeEnum.Standard
}

const toComboboxData = (
  data: GetQuickbooksIntegrationItemsQuery | undefined,
  translate: TranslateFunc,
): BasicComboBoxData[] =>
  (data?.integrationItems?.collection || []).map((item) => toQuickbooksOption(item, translate))

// Owned by the drawer and fetched once: the form wrappers mount and unmount with the billing
// entity tabs, so a query of theirs would re-run on every switch.
export const useQuickbooksIntegrationItems = (
  formType: QuickbooksFormType,
  integrationId: string | undefined,
): UseQuickbooksIntegrationItemsReturn => {
  const { translate } = useInternationalization()
  const itemType = getItemType(formType)

  const { data, loading: itemsFetchLoading } = useGetQuickbooksIntegrationItemsQuery({
    variables: { integrationId: integrationId ?? '', itemType, limit: ITEMS_LIMIT },
    skip: !integrationId,
  })

  const [triggerAccountItemRefetch, { loading: accountItemsLoading }] =
    useTriggerQuickbooksIntegrationAccountsRefetchMutation({
      ...(integrationId && {
        variables: { input: { integrationId } },
      }),
      refetchQueries: ['getQuickbooksIntegrationItems'],
    })

  const [triggerItemRefetch, { loading: refetchItemsLoading }] =
    useTriggerQuickbooksIntegrationItemsRefetchMutation({
      ...(integrationId && {
        variables: { input: { integrationId } },
      }),
      refetchQueries: ['getQuickbooksIntegrationItems'],
    })

  const [triggerTaxCodeRefetch, { loading: taxCodesLoading }] =
    useTriggerQuickbooksIntegrationTaxCodesRefetchMutation({
      ...(integrationId && {
        variables: { input: { integrationId } },
      }),
      refetchQueries: ['getQuickbooksIntegrationItems'],
    })

  const items = useMemo(() => toComboboxData(data, translate), [data, translate])

  // The API replaces the whole catalog on each fetch, so two at once collide on its unique index.
  const isRefreshingRef = useRef(false)

  const refresh = useCallback((): void => {
    if (isRefreshingRef.current) return

    isRefreshingRef.current = true

    const triggers: Record<IntegrationItemTypeEnum, () => Promise<unknown>> = {
      [IntegrationItemTypeEnum.Account]: triggerAccountItemRefetch,
      [IntegrationItemTypeEnum.Customer]: triggerItemRefetch,
      [IntegrationItemTypeEnum.Standard]: triggerItemRefetch,
      [IntegrationItemTypeEnum.Tax]: triggerTaxCodeRefetch,
    }
    const trigger = triggers[itemType]

    // The error link only toasts GraphQL errors: a network failure still rejects.
    void trigger()
      .catch(() => {
        addToast({ severity: 'danger', translateKey: 'text_62b31e1f6a5b8b1b745ece48' })
      })
      .finally(() => {
        isRefreshingRef.current = false
      })
  }, [itemType, triggerAccountItemRefetch, triggerItemRefetch, triggerTaxCodeRefetch])

  // A tax code can get a rate in QuickBooks after the last sync, and only a 0% code can be
  // picked: the drawer syncs the few tax codes each time it opens instead of waiting for a click.
  // Once per integration and mount, so a new `refresh` identity never syncs again.
  const syncedTaxCodesIntegrationIdRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (itemType !== IntegrationItemTypeEnum.Tax || !integrationId) return
    if (syncedTaxCodesIntegrationIdRef.current === integrationId) return

    syncedTaxCodesIntegrationIdRef.current = integrationId
    refresh()
  }, [integrationId, itemType, refresh])

  return {
    items,
    // Gated on the first load: under cache-and-network a reopened drawer revalidates a cached
    // catalog, and `loading` alone would spin over the list the field is already showing.
    isLoading:
      (itemsFetchLoading && !data) || refetchItemsLoading || accountItemsLoading || taxCodesLoading,
    refresh,
  }
}

// Owned by each form wrapper: the result of a search belongs to the field that ran it, and dies
// with it, so another field is neither narrowed by it nor left holding it.
export const useQuickbooksIntegrationItemSearch = (
  formType: QuickbooksFormType,
  integrationId: string | undefined,
): UseQuickbooksIntegrationItemSearchReturn => {
  const { translate } = useInternationalization()
  const [searchResults, setSearchResults] = useState<BasicComboBoxData[] | undefined>(undefined)
  const [latestSearchTerm, setLatestSearchTerm] = useState<string | undefined>(undefined)

  const [rawSearchItems, { data, loading, variables }] = useGetQuickbooksIntegrationItemsLazyQuery({
    notifyOnNetworkStatusChange: true,
  })

  // useDebouncedSearch memoises the first `search` it is given: the query params are read from the
  // ref at call time, since a value captured here would never be refreshed.
  const queryParamsRef = useRef({ integrationId, itemType: getItemType(formType) })

  queryParamsRef.current = { integrationId, itemType: getItemType(formType) }

  useEffect(() => {
    if (
      loading ||
      !data ||
      !latestSearchTerm ||
      variables?.searchTerm !== latestSearchTerm ||
      variables.integrationId !== queryParamsRef.current.integrationId ||
      variables.itemType !== queryParamsRef.current.itemType
    ) {
      return
    }

    setSearchResults(toComboboxData(data, translate))
  }, [data, loading, variables, latestSearchTerm, translate])

  const search = useCallback<
    LazyQueryExecFunction<
      GetQuickbooksIntegrationItemsQuery,
      GetQuickbooksIntegrationItemsQueryVariables
    >
  >(
    (options) => {
      const { integrationId: currentIntegrationId, itemType } = queryParamsRef.current
      const searchTerm = options?.variables?.searchTerm ?? undefined
      const queryVariables = {
        ...options?.variables,
        limit: ITEMS_LIMIT,
        integrationId: currentIntegrationId ?? '',
        itemType,
      }

      setLatestSearchTerm(searchTerm)

      // Clearing the search falls back to the catalog the drawer already holds: the cache-only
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
