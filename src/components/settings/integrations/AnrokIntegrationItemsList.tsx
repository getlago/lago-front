import { gql } from '@apollo/client'

import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  AnrokIntegrationItemsListAddonsFragmentDoc,
  AnrokIntegrationItemsListBillableMetricsFragmentDoc,
  AnrokIntegrationItemsListDefaultFragmentDoc,
  AnrokIntegrationItemsListProductsFragmentDoc,
  MappableTypeEnum,
  useGetAddOnsForAnrokItemsListLazyQuery,
  useGetAnrokIntegrationCollectionMappingsLazyQuery,
  useGetBillableMetricsForAnrokItemsListLazyQuery,
  useGetProductsForAnrokItemsListLazyQuery,
} from '~/generated/graphql'
import { useAnrokIntegrationMapItemDrawer } from '~/pages/settings/integrations/AnrokIntegrationMapItemDrawer'

import AnrokIntegrationItemsListAddons from './AnrokIntegrationItemsListAddons'
import AnrokIntegrationItemsListBillableMetrics from './AnrokIntegrationItemsListBillableMetrics'
import AnrokIntegrationItemsListDefault from './AnrokIntegrationItemsListDefault'
import AnrokIntegrationItemsListProducts from './AnrokIntegrationItemsListProducts'
import TaxIntegrationItemsListHeader from './TaxIntegrationItemsListHeader'
import {
  SelectedItemTypeEnum,
  useIntegrationItemsListSelection,
} from './useIntegrationItemsListSelection'
import { useTaxIntegrationItemsListFetch } from './useTaxIntegrationItemsListFetch'

gql`
  fragment AnrokIntegrationItems on AnrokIntegration {
    id # integrationId received in props
  }

  query getAnrokIntegrationCollectionMappings($integrationId: ID!) {
    integrationCollectionMappings(integrationId: $integrationId) {
      collection {
        id
        ...AnrokIntegrationItemsListDefault
      }
    }
  }

  query getAddOnsForAnrokItemsList(
    $page: Int
    $limit: Int
    $searchTerm: String
    # integrationId used in item list fragment
    $integrationId: ID!
  ) {
    addOns(page: $page, limit: $limit, searchTerm: $searchTerm) {
      metadata {
        currentPage
        totalPages
        totalCount
      }
      collection {
        id
        ...AnrokIntegrationItemsListAddons
      }
    }
  }

  query getBillableMetricsForAnrokItemsList(
    $page: Int
    $limit: Int
    $searchTerm: String
    # integrationId used in item list fragment
    $integrationId: ID!
  ) {
    billableMetrics(page: $page, limit: $limit, searchTerm: $searchTerm) {
      metadata {
        currentPage
        totalPages
        totalCount
      }
      collection {
        id
        ...AnrokIntegrationItemsListBillableMetrics
      }
    }
  }

  query getProductsForAnrokItemsList(
    $page: Int
    $limit: Int
    $searchTerm: String
    # integrationId used in item list fragment
    $integrationId: ID!
  ) {
    products(page: $page, limit: $limit, searchTerm: $searchTerm) {
      metadata {
        currentPage
        totalPages
        totalCount
      }
      collection {
        id
        ...AnrokIntegrationItemsListProducts
      }
    }
  }

  ${AnrokIntegrationItemsListDefaultFragmentDoc}
  ${AnrokIntegrationItemsListAddonsFragmentDoc}
  ${AnrokIntegrationItemsListBillableMetricsFragmentDoc}
  ${AnrokIntegrationItemsListProductsFragmentDoc}
`

const AnrokIntegrationItemsList = ({ integrationId }: { integrationId: string }) => {
  const { openDrawer: openIntegrationMapItemDrawer } = useAnrokIntegrationMapItemDrawer()
  const selection = useIntegrationItemsListSelection()
  const { selectedItemType, canViewProducts, canViewLegacyMappingTypes } = selection

  const [
    getDefaultItems,
    {
      data: collectionMappingData,
      loading: collectionMappingLoading,
      error: collectionMappingError,
    },
  ] = useGetAnrokIntegrationCollectionMappingsLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      integrationId,
    },
  })

  const [
    getAddonList,
    {
      data: addonData,
      loading: addonLoading,
      error: addonError,
      variables: addonVariables,
      fetchMore: fetchMoreAddons,
    },
  ] = useGetAddOnsForAnrokItemsListLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      limit: DEFAULT_PAGE_SIZE,
      integrationId,
    },
  })

  const [
    getBillableMetricsList,
    {
      data: billableMetricsData,
      loading: billableMetricsLoading,
      error: billableMetricsError,
      variables: billableMetricsVariables,
      fetchMore: fetchMoreBillableMetrics,
    },
  ] = useGetBillableMetricsForAnrokItemsListLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      limit: DEFAULT_PAGE_SIZE,
      integrationId,
    },
  })

  const [
    getProductsList,
    {
      data: productsData,
      loading: productsLoading,
      error: productsError,
      variables: productsVariables,
      fetchMore: fetchMoreProducts,
    },
  ] = useGetProductsForAnrokItemsListLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      limit: DEFAULT_PAGE_SIZE,
      integrationId,
    },
  })

  const search = useTaxIntegrationItemsListFetch({
    integrationId,
    ...selection,
    getDefaultItems,
    getAddonList,
    addonLoading,
    getBillableMetricsList,
    billableMetricsLoading,
    getProductsList,
    productsLoading,
  })

  return (
    <>
      <TaxIntegrationItemsListHeader {...selection} {...search} />

      {selectedItemType === SelectedItemTypeEnum.Default && (
        <AnrokIntegrationItemsListDefault
          defaultItems={collectionMappingData?.integrationCollectionMappings?.collection}
          integrationId={integrationId}
          isLoading={collectionMappingLoading}
          hasError={!!collectionMappingError}
          openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
          canViewLegacyMappings={canViewLegacyMappingTypes}
        />
      )}
      {selectedItemType === MappableTypeEnum.AddOn && canViewLegacyMappingTypes && (
        <AnrokIntegrationItemsListAddons
          data={addonData}
          fetchMoreAddons={fetchMoreAddons}
          integrationId={integrationId}
          isLoading={search.isLoadingAddons}
          hasError={!!addonError}
          openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
          searchTerm={addonVariables?.searchTerm}
        />
      )}
      {selectedItemType === MappableTypeEnum.BillableMetric && canViewLegacyMappingTypes && (
        <AnrokIntegrationItemsListBillableMetrics
          data={billableMetricsData}
          fetchMoreBillableMetrics={fetchMoreBillableMetrics}
          integrationId={integrationId}
          isLoading={search.isLoadingBillableMetrics}
          hasError={!!billableMetricsError}
          openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
          searchTerm={billableMetricsVariables?.searchTerm}
        />
      )}
      {selectedItemType === MappableTypeEnum.Product && canViewProducts && (
        <AnrokIntegrationItemsListProducts
          data={productsData}
          fetchMoreProducts={fetchMoreProducts}
          integrationId={integrationId}
          isLoading={search.isLoadingProducts}
          hasError={!!productsError}
          openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
          searchTerm={productsVariables?.searchTerm}
        />
      )}
    </>
  )
}

export default AnrokIntegrationItemsList
