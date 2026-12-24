import { gql } from '@apollo/client'

import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  FonoaIntegrationItemsListAddonsFragmentDoc,
  FonoaIntegrationItemsListBillableMetricsFragmentDoc,
  FonoaIntegrationItemsListDefaultFragmentDoc,
  FonoaIntegrationItemsListProductsFragmentDoc,
  MappableTypeEnum,
  useGetAddOnsForFonoaItemsListLazyQuery,
  useGetBillableMetricsForFonoaItemsListLazyQuery,
  useGetFonoaIntegrationCollectionMappingsLazyQuery,
  useGetProductsForFonoaItemsListLazyQuery,
} from '~/generated/graphql'
import { useFonoaIntegrationMapItemDrawer } from '~/pages/settings/integrations/FonoaIntegrationMapItemDrawer'

import FonoaIntegrationItemsListAddons from './FonoaIntegrationItemsListAddons'
import FonoaIntegrationItemsListBillableMetrics from './FonoaIntegrationItemsListBillableMetrics'
import FonoaIntegrationItemsListDefault from './FonoaIntegrationItemsListDefault'
import FonoaIntegrationItemsListProducts from './FonoaIntegrationItemsListProducts'
import TaxIntegrationItemsListHeader from './TaxIntegrationItemsListHeader'
import {
  SelectedItemTypeEnum,
  useIntegrationItemsListSelection,
} from './useIntegrationItemsListSelection'
import { useTaxIntegrationItemsListFetch } from './useTaxIntegrationItemsListFetch'

gql`
  fragment FonoaIntegrationItems on FonoaIntegration {
    id # integrationId received in props
  }

  query getFonoaIntegrationCollectionMappings($integrationId: ID!) {
    integrationCollectionMappings(integrationId: $integrationId) {
      collection {
        id
        ...FonoaIntegrationItemsListDefault
      }
    }
  }

  query getAddOnsForFonoaItemsList(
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
        ...FonoaIntegrationItemsListAddons
      }
    }
  }

  query getBillableMetricsForFonoaItemsList(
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
        ...FonoaIntegrationItemsListBillableMetrics
      }
    }
  }

  query getProductsForFonoaItemsList(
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
        ...FonoaIntegrationItemsListProducts
      }
    }
  }

  ${FonoaIntegrationItemsListDefaultFragmentDoc}
  ${FonoaIntegrationItemsListAddonsFragmentDoc}
  ${FonoaIntegrationItemsListBillableMetricsFragmentDoc}
  ${FonoaIntegrationItemsListProductsFragmentDoc}
`

const FonoaIntegrationItemsList = ({ integrationId }: { integrationId: string }) => {
  const { openDrawer: openIntegrationMapItemDrawer } = useFonoaIntegrationMapItemDrawer()
  const selection = useIntegrationItemsListSelection()
  const { selectedItemType, canViewProducts, canViewLegacyMappingTypes } = selection

  const [
    getDefaultItems,
    {
      data: collectionMappingData,
      loading: collectionMappingLoading,
      error: collectionMappingError,
    },
  ] = useGetFonoaIntegrationCollectionMappingsLazyQuery({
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
  ] = useGetAddOnsForFonoaItemsListLazyQuery({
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
  ] = useGetBillableMetricsForFonoaItemsListLazyQuery({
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
  ] = useGetProductsForFonoaItemsListLazyQuery({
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
        <FonoaIntegrationItemsListDefault
          defaultItems={collectionMappingData?.integrationCollectionMappings?.collection}
          integrationId={integrationId}
          isLoading={collectionMappingLoading}
          hasError={!!collectionMappingError}
          openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
          canViewLegacyMappings={canViewLegacyMappingTypes}
        />
      )}
      {selectedItemType === MappableTypeEnum.AddOn && canViewLegacyMappingTypes && (
        <FonoaIntegrationItemsListAddons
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
        <FonoaIntegrationItemsListBillableMetrics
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
        <FonoaIntegrationItemsListProducts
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

export default FonoaIntegrationItemsList
