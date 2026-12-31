import { gql } from '@apollo/client'
import { generatePath } from 'react-router'

import { ProductCatalogTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { PRODUCT_CATALOG_TAB_ROUTE } from '~/core/router'
import {
  GetProductsForStripeItemsListQuery,
  InputMaybe,
  MappableTypeEnum,
  useGetProductsForStripeItemsListLazyQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { OpenMappableIntegrationMapItemDrawer } from '~/pages/settings/integrations/common'
import { STRIPE_MAPPING_PROVIDER } from '~/pages/settings/integrations/common/const'
import FetchableIntegrationItemList from '~/pages/settings/integrations/FetchableIntegrationItemList'

gql`
  fragment StripeIntegrationItemsListProducts on Product {
    id
    name
    code
    integrationMappings(integrationId: $integrationId) {
      id
      externalId
      externalAccountCode
      externalName
      mappableType
      billingEntityId
    }
  }
`

type StripeIntegrationItemsListProductsProps = {
  data: GetProductsForStripeItemsListQuery | undefined
  fetchMoreProducts: ReturnType<typeof useGetProductsForStripeItemsListLazyQuery>[1]['fetchMore']
  hasError: boolean
  integrationId: string
  searchTerm: InputMaybe<string> | undefined
  isLoading: boolean
  openIntegrationMapItemDrawer?: OpenMappableIntegrationMapItemDrawer
}

const StripeIntegrationItemsListProducts = ({
  data,
  fetchMoreProducts,
  hasError,
  integrationId,
  isLoading,
  searchTerm,
  openIntegrationMapItemDrawer,
}: StripeIntegrationItemsListProductsProps) => {
  const { translate } = useInternationalization()
  const productsRoute = generatePath(PRODUCT_CATALOG_TAB_ROUTE, {
    tab: ProductCatalogTabsOptionsEnum.products,
  })

  return (
    <FetchableIntegrationItemList
      integrationId={integrationId}
      data={data?.products}
      fetchMore={fetchMoreProducts}
      hasError={hasError}
      searchTerm={searchTerm}
      isLoading={isLoading}
      createRoute={productsRoute}
      mappableType={MappableTypeEnum.Product}
      provider={STRIPE_MAPPING_PROVIDER}
      firstColumnName={translate('text_1783980718114nwd34e3ji77')}
      displayBillingEntities={false}
      openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
    />
  )
}

export default StripeIntegrationItemsListProducts
