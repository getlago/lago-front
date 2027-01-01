import { GetProductsForStripeItemsListQuery, MappableTypeEnum } from '~/generated/graphql'
import { STRIPE_MAPPING_PROVIDER } from '~/pages/settings/integrations/common/const'
import { FetchIntegrationItemsListProps } from '~/pages/settings/integrations/FetchableIntegrationItemList/types'
import { render } from '~/test-utils'

import StripeIntegrationItemsListProducts from '../StripeIntegrationItemsListProducts'

let capturedListProps: FetchIntegrationItemsListProps | undefined

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/pages/settings/integrations/FetchableIntegrationItemList', () => ({
  __esModule: true,
  default: (props: FetchIntegrationItemsListProps) => {
    capturedListProps = props

    return null
  },
}))

const productsData: GetProductsForStripeItemsListQuery = {
  products: {
    collection: [
      { id: 'product-1', name: 'API calls', code: 'api_calls', integrationMappings: [] },
    ],
    metadata: { currentPage: 1, totalCount: 1, totalPages: 1 },
  },
}

describe('StripeIntegrationItemsListProducts', () => {
  it('hands the products and the drawer it is given to the shared list, as Stripe mappings', () => {
    const fetchMoreProducts = jest.fn()
    const openIntegrationMapItemDrawer = jest.fn()

    render(
      <StripeIntegrationItemsListProducts
        data={productsData}
        fetchMoreProducts={fetchMoreProducts}
        hasError={false}
        integrationId="invoicing-id"
        isLoading={false}
        searchTerm="calls"
        openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
      />,
    )

    expect(capturedListProps).toEqual({
      integrationId: 'invoicing-id',
      data: productsData.products,
      fetchMore: fetchMoreProducts,
      hasError: false,
      searchTerm: 'calls',
      isLoading: false,
      createRoute: '/product-catalog/products',
      mappableType: MappableTypeEnum.Product,
      provider: STRIPE_MAPPING_PROVIDER,
      firstColumnName: 'text_1783980718114nwd34e3ji77',
      displayBillingEntities: false,
      openIntegrationMapItemDrawer,
    })
  })

  it('gives no drawer to the shared list when it has none, so that the rows open nothing', () => {
    render(
      <StripeIntegrationItemsListProducts
        data={productsData}
        fetchMoreProducts={jest.fn()}
        hasError={false}
        integrationId="invoicing-id"
        isLoading={false}
        searchTerm={undefined}
      />,
    )

    expect(capturedListProps?.openIntegrationMapItemDrawer).toBeUndefined()
  })
})
