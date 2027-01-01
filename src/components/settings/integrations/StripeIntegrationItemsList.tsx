import { gql } from '@apollo/client'

import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  MappableTypeEnum,
  StripeIntegrationItemsListDefaultFragmentDoc,
  StripeIntegrationItemsListProductsFragmentDoc,
  useGetProductsForStripeItemsListLazyQuery,
  useGetStripeIntegrationCollectionMappingsLazyQuery,
} from '~/generated/graphql'
import { usePermissions } from '~/hooks/usePermissions'
import { useStripeIntegrationMapItemDrawer } from '~/pages/settings/integrations/StripeIntegrationMapItemDrawer/useStripeIntegrationMapItemDrawer'

import StripeIntegrationItemsListDefault from './StripeIntegrationItemsListDefault'
import StripeIntegrationItemsListProducts from './StripeIntegrationItemsListProducts'
import TaxIntegrationItemsListHeader from './TaxIntegrationItemsListHeader'
import {
  SelectedItemTypeEnum,
  useIntegrationItemsListSelection,
} from './useIntegrationItemsListSelection'
import { useTaxIntegrationItemsListFetch } from './useTaxIntegrationItemsListFetch'

gql`
  query getStripeIntegrationCollectionMappings($integrationId: ID!) {
    integrationCollectionMappings(integrationId: $integrationId) {
      collection {
        id
        ...StripeIntegrationItemsListDefault
      }
    }
  }

  query getProductsForStripeItemsList(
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
        ...StripeIntegrationItemsListProducts
      }
    }
  }

  ${StripeIntegrationItemsListDefaultFragmentDoc}
  ${StripeIntegrationItemsListProductsFragmentDoc}
`

type StripeIntegrationItemsListProps = {
  integrationId: string
}

const StripeIntegrationItemsList = ({ integrationId }: StripeIntegrationItemsListProps) => {
  const selection = useIntegrationItemsListSelection()
  const { selectedItemType, canViewProducts } = selection
  const { hasPermissions } = usePermissions()
  const { openDrawer } = useStripeIntegrationMapItemDrawer()
  const canUpdateMappings = hasPermissions(['organizationIntegrationsUpdate'])

  const [
    getDefaultItems,
    {
      data: collectionMappingData,
      loading: collectionMappingLoading,
      error: collectionMappingError,
    },
  ] = useGetStripeIntegrationCollectionMappingsLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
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
  ] = useGetProductsForStripeItemsListLazyQuery({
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
    getProductsList,
    productsLoading,
  })

  return (
    <>
      <TaxIntegrationItemsListHeader {...selection} {...search} />

      {selectedItemType === SelectedItemTypeEnum.Default && (
        <StripeIntegrationItemsListDefault
          defaultItems={collectionMappingData?.integrationCollectionMappings?.collection}
          integrationId={integrationId}
          isLoading={collectionMappingLoading && !collectionMappingData}
          hasError={!!collectionMappingError}
          openIntegrationMapItemDrawer={canUpdateMappings ? openDrawer : undefined}
        />
      )}
      {selectedItemType === MappableTypeEnum.Product && canViewProducts && (
        <StripeIntegrationItemsListProducts
          data={productsData}
          fetchMoreProducts={fetchMoreProducts}
          integrationId={integrationId}
          isLoading={search.isLoadingProducts}
          hasError={!!productsError}
          searchTerm={productsVariables?.searchTerm}
          openIntegrationMapItemDrawer={canUpdateMappings ? openDrawer : undefined}
        />
      )}
    </>
  )
}

export default StripeIntegrationItemsList
