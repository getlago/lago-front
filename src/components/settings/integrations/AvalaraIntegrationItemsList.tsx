import { gql } from '@apollo/client'

import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  AvalaraIntegrationItemsListAddonsFragmentDoc,
  AvalaraIntegrationItemsListBillableMetricsFragmentDoc,
  AvalaraIntegrationItemsListDefaultFragmentDoc,
  AvalaraIntegrationItemsListProductsFragmentDoc,
  MappableTypeEnum,
  useGetAddOnsForAvalaraItemsListLazyQuery,
  useGetAvalaraIntegrationCollectionMappingsLazyQuery,
  useGetBillableMetricsForAvalaraItemsListLazyQuery,
  useGetProductsForAvalaraItemsListLazyQuery,
} from '~/generated/graphql'
import { useAvalaraIntegrationMapItemDrawer } from '~/pages/settings/integrations/AvalaraIntegrationMapItemDrawer'

import AvalaraIntegrationItemsListAddons from './AvalaraIntegrationItemsListAddons'
import AvalaraIntegrationItemsListBillableMetrics from './AvalaraIntegrationItemsListBillableMetrics'
import AvalaraIntegrationItemsListDefault from './AvalaraIntegrationItemsListDefault'
import AvalaraIntegrationItemsListProducts from './AvalaraIntegrationItemsListProducts'
import TaxIntegrationItemsListHeader from './TaxIntegrationItemsListHeader'
import {
  SelectedItemTypeEnum,
  useIntegrationItemsListSelection,
} from './useIntegrationItemsListSelection'
import { useTaxIntegrationItemsListFetch } from './useTaxIntegrationItemsListFetch'

gql`
  fragment AvalaraIntegrationItems on AvalaraIntegration {
    id # integrationId received in props
  }

  query getAvalaraIntegrationCollectionMappings($integrationId: ID!) {
    integrationCollectionMappings(integrationId: $integrationId) {
      collection {
        id
        ...AvalaraIntegrationItemsListDefault
      }
    }
  }

  query getAddOnsForAvalaraItemsList(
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
        ...AvalaraIntegrationItemsListAddons
      }
    }
  }

  query getBillableMetricsForAvalaraItemsList(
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
        ...AvalaraIntegrationItemsListBillableMetrics
      }
    }
  }

  query getProductsForAvalaraItemsList(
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
        ...AvalaraIntegrationItemsListProducts
      }
    }
  }

  ${AvalaraIntegrationItemsListDefaultFragmentDoc}
  ${AvalaraIntegrationItemsListAddonsFragmentDoc}
  ${AvalaraIntegrationItemsListBillableMetricsFragmentDoc}
  ${AvalaraIntegrationItemsListProductsFragmentDoc}
`

const AvalaraIntegrationItemsList = ({ integrationId }: { integrationId: string }) => {
  const { openDrawer: openIntegrationMapItemDrawer } = useAvalaraIntegrationMapItemDrawer()
  const selection = useIntegrationItemsListSelection()
  const { selectedItemType, canViewProducts, canViewLegacyMappingTypes } = selection

  const [
    getDefaultItems,
    {
      data: collectionMappingData,
      loading: collectionMappingLoading,
      error: collectionMappingError,
    },
  ] = useGetAvalaraIntegrationCollectionMappingsLazyQuery({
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
  ] = useGetAddOnsForAvalaraItemsListLazyQuery({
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
  ] = useGetBillableMetricsForAvalaraItemsListLazyQuery({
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
  ] = useGetProductsForAvalaraItemsListLazyQuery({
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
        <AvalaraIntegrationItemsListDefault
          defaultItems={collectionMappingData?.integrationCollectionMappings?.collection}
          integrationId={integrationId}
          isLoading={collectionMappingLoading}
          hasError={!!collectionMappingError}
          openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
          canViewLegacyMappings={canViewLegacyMappingTypes}
        />
      )}
      {selectedItemType === MappableTypeEnum.AddOn && canViewLegacyMappingTypes && (
        <AvalaraIntegrationItemsListAddons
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
        <AvalaraIntegrationItemsListBillableMetrics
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
        <AvalaraIntegrationItemsListProducts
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

export default AvalaraIntegrationItemsList
