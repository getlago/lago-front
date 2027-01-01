import { useEffect } from 'react'

import { MappableTypeEnum } from '~/generated/graphql'
import { useDebouncedSearch } from '~/hooks/useDebouncedSearch'

import {
  SelectedItemTypeEnum,
  useIntegrationItemsListSelection,
} from './useIntegrationItemsListSelection'

type LazyQuery = NonNullable<Parameters<typeof useDebouncedSearch>[0]>

type UseTaxIntegrationItemsListFetchParams = Pick<
  ReturnType<typeof useIntegrationItemsListSelection>,
  'selectedItemType' | 'canViewProducts' | 'canViewLegacyMappingTypes'
> & {
  integrationId: string
  getDefaultItems: LazyQuery
  // A list that only maps products has no add-ons or billable metrics to fetch.
  getAddonList?: LazyQuery
  addonLoading?: boolean
  getBillableMetricsList?: LazyQuery
  billableMetricsLoading?: boolean
  getProductsList: LazyQuery
  productsLoading: boolean
}

export type TaxIntegrationItemsListSearch = {
  debouncedSearchAddons: ReturnType<typeof useDebouncedSearch>['debouncedSearch']
  isLoadingAddons: boolean
  debouncedSearchBillableMetrics: ReturnType<typeof useDebouncedSearch>['debouncedSearch']
  isLoadingBillableMetrics: boolean
  debouncedSearchProducts: ReturnType<typeof useDebouncedSearch>['debouncedSearch']
  isLoadingProducts: boolean
}

/** Fetches the list of the selected item type, and debounces its search */
export const useTaxIntegrationItemsListFetch = ({
  integrationId,
  selectedItemType,
  canViewProducts,
  canViewLegacyMappingTypes,
  getDefaultItems,
  getAddonList,
  addonLoading,
  getBillableMetricsList,
  billableMetricsLoading,
  getProductsList,
  productsLoading,
}: UseTaxIntegrationItemsListFetchParams): TaxIntegrationItemsListSearch => {
  const { debouncedSearch: debouncedSearchAddons, isLoading: isLoadingAddons } = useDebouncedSearch(
    getAddonList,
    addonLoading,
    { fetchOnMount: false },
  )
  const { debouncedSearch: debouncedSearchBillableMetrics, isLoading: isLoadingBillableMetrics } =
    useDebouncedSearch(getBillableMetricsList, billableMetricsLoading, { fetchOnMount: false })
  const { debouncedSearch: debouncedSearchProducts, isLoading: isLoadingProducts } =
    useDebouncedSearch(getProductsList, productsLoading, { fetchOnMount: false })

  useEffect(() => {
    if (!integrationId) return

    if (selectedItemType === SelectedItemTypeEnum.Default) {
      getDefaultItems()
    } else if (selectedItemType === MappableTypeEnum.AddOn && canViewLegacyMappingTypes) {
      getAddonList?.()
    } else if (selectedItemType === MappableTypeEnum.BillableMetric && canViewLegacyMappingTypes) {
      getBillableMetricsList?.()
    } else if (selectedItemType === MappableTypeEnum.Product && canViewProducts) {
      getProductsList()
    }
  }, [
    integrationId,
    selectedItemType,
    canViewLegacyMappingTypes,
    canViewProducts,
    getAddonList,
    getDefaultItems,
    getBillableMetricsList,
    getProductsList,
  ])

  return {
    debouncedSearchAddons,
    isLoadingAddons,
    debouncedSearchBillableMetrics,
    isLoadingBillableMetrics,
    debouncedSearchProducts,
    isLoadingProducts,
  }
}
