import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderAction } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import {
  COPY_TO_PRODUCTION_ACTION_TEST_ID,
  useCopyToProduction,
} from '~/components/sandbox/useCopyToProduction'
import {
  ProductCatalogTabsOptionsEnum,
  ProductDetailsTabsOptionsEnum,
} from '~/core/constants/tabsOptions'
import { PRODUCT_CATALOG_TAB_ROUTE, PRODUCT_DETAILS_ROUTE, useNavigate } from '~/core/router'
import {
  CopyToProductionItemTypeEnum,
  LagoApiError,
  ProductForDeleteProductDialogFragmentDoc,
  ProductForDrawerFragmentDoc,
  ProductForFilterPreviewFragmentDoc,
  ProductTypeEnum,
  RateCardForPreviewProductFragmentDoc,
  useGetProductForDetailsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'
import { usePermissions } from '~/hooks/usePermissions'

import CatalogPlansTabList from './CatalogPlansTabList'
import ProductActivityLogs from './ProductActivityLogs'
import { ProductDetailsOverview } from './ProductDetailsOverview'
import ProductFilterPreview from './ProductFilterPreview'
import RateCardPreview from './RateCardPreview'

import { useDeleteProductDialog } from '../dialogs/useDeleteProductDialog'
import { useProductDrawer } from '../drawers/product/useProductDrawer'
import { useProductFilterDrawer } from '../drawers/productFilter/useProductFilterDrawer'
import {
  RATE_CARD_DRAWER_TITLE_CREATE_KEY,
  useRateCardDrawer,
} from '../drawers/rateCard/useRateCardDrawer'

gql`
  fragment ProductForProductDetails on Product {
    id
    name
    code
    ...RateCardForPreviewProduct
    ...ProductForFilterPreview
    ...ProductForDrawer
    ...ProductForDeleteProductDialog
  }

  query getProductForDetails($id: ID!) {
    product(id: $id) {
      id
      ...ProductForProductDetails
    }
  }

  ${RateCardForPreviewProductFragmentDoc}
  ${ProductForFilterPreviewFragmentDoc}
  ${ProductForDrawerFragmentDoc}
  ${ProductForDeleteProductDialogFragmentDoc}
`

const PRODUCT_ITEMS_LIST_PATH = generatePath(PRODUCT_CATALOG_TAB_ROUTE, {
  tab: ProductCatalogTabsOptionsEnum.products,
})

export const PRODUCT_DETAILS_CREATE_FILTER_TEST_ID = 'product-details-create-filter'
export const PRODUCT_DETAILS_CREATE_RATE_CARD_TEST_ID = 'product-details-create-rate-card'

const ProductDetails = () => {
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { productId } = useParams()
  const { isPremium } = useCurrentUser()
  const { hasPermissions } = usePermissions()
  const { openDrawer: openEditProductDrawer } = useProductDrawer()
  const { openDrawer: openProductFilterDrawer } = useProductFilterDrawer()
  const { openDrawer: openRateCardDrawer } = useRateCardDrawer()
  const { openDeleteProductDialog } = useDeleteProductDialog()
  const { canCopyToProduction, copyToProduction } = useCopyToProduction()

  const { data, loading, error } = useGetProductForDetailsQuery({
    variables: { id: productId as string },
    skip: !productId,
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  useNotFoundRedirect({
    error,
    loading,
    redirectTo: PRODUCT_ITEMS_LIST_PATH,
    translateKey: 'text_1783980718114522760cy1qb',
  })

  const product = data?.product

  const actions: MainHeaderAction[] = [
    {
      type: 'dropdown',
      label: translate('text_626162c62f790600f850b6fe'),
      dataTest: 'product-item-details-actions',
      items: [
        {
          label: translate('text_625fd39a15394c0117e7d792'),
          dataTest: 'product-item-details-edit',
          hidden: !hasPermissions(['productsUpdate']),
          onClick: (closePopper) => {
            if (product) openEditProductDrawer({ product })
            closePopper()
          },
        },
        {
          label: translate('text_17836220307039rf790f045t'),
          dataTest: PRODUCT_DETAILS_CREATE_FILTER_TEST_ID,
          hidden:
            !hasPermissions(['productsCreate']) ||
            product?.productType !== ProductTypeEnum.Metered ||
            !product.billableMetric?.filters?.length,
          onClick: (closePopper) => {
            if (product) {
              openProductFilterDrawer({
                attachToProduct: {
                  id: product.id,
                  name: product.name,
                  code: product.code,
                  billableMetricFilters: product.billableMetric?.filters ?? [],
                },
              })
            }
            closePopper()
          },
        },
        {
          label: translate(RATE_CARD_DRAWER_TITLE_CREATE_KEY),
          dataTest: PRODUCT_DETAILS_CREATE_RATE_CARD_TEST_ID,
          hidden: !hasPermissions(['rateCardsCreate']),
          onClick: (closePopper) => {
            if (product) openRateCardDrawer({ attachToProduct: product })
            closePopper()
          },
        },
        {
          label: translate('text_1795431906432py065218gdv'),
          dataTest: COPY_TO_PRODUCTION_ACTION_TEST_ID,
          hidden: !canCopyToProduction || !product,
          onClick: (closePopper) => {
            if (!product) return

            copyToProduction({
              itemType: CopyToProductionItemTypeEnum.Product,
              id: product.id,
              code: product.code,
            })
            closePopper()
          },
        },
        {
          label: translate('text_629728388c4d2300e2d38182'),
          dataTest: 'product-item-details-delete',
          hidden: !hasPermissions(['productsDelete']),
          onClick: (closePopper) => {
            if (product) {
              openDeleteProductDialog({
                product,
                callback: () => navigate(PRODUCT_ITEMS_LIST_PATH),
              })
            }
            closePopper()
          },
        },
      ],
    },
  ]

  const activeTabContent = useMainHeaderTabContent()

  return (
    <>
      <MainHeader.Configure
        // The MainHeader config snapshot strips functions, so the action
        // closures capture `product` from the last push. Encode the mutable
        // fields the closures depend on (but that the header does not display)
        // so an edit touching only those re-pushes fresh closures.
        snapshotKey={`${product?.code}|${product?.description}|${product?.invoiceDisplayName}|${product?.attachedToPlanOrSubscription}|${JSON.stringify(product?.productCategory)}|${JSON.stringify(product?.billableMetric)}|${product?.productType}`}
        breadcrumb={[
          { label: translate('text_1783019143196z1oi70j03vt'), path: PRODUCT_ITEMS_LIST_PATH },
          { label: translate('text_1783980718114nwd34e3ji77') },
        ]}
        entity={{
          viewName: product?.name || '',
          viewNameLoading: loading,
          metadata: product?.code ? (
            <TypographyWithCopy variant="body">{product.code}</TypographyWithCopy>
          ) : undefined,
          metadataLoading: loading,
        }}
        actions={{ items: actions, loading }}
        tabs={[
          {
            title: translate('text_628cf761cbe6820138b8f2e4'),
            link: generatePath(PRODUCT_DETAILS_ROUTE, {
              productId: productId as string,
              tab: ProductDetailsTabsOptionsEnum.overview,
            }),
            content: (
              <DetailsPage.Container className="pt-6">
                <ProductDetailsOverview />
              </DetailsPage.Container>
            ),
          },
          {
            title: translate('text_1783104239825nxqno33u945'),
            link: generatePath(PRODUCT_DETAILS_ROUTE, {
              productId: productId as string,
              tab: ProductDetailsTabsOptionsEnum.rateCards,
            }),
            content: product ? (
              <DetailsPage.Container className="pt-6">
                <RateCardPreview scope={{ product }} />
              </DetailsPage.Container>
            ) : null,
          },
          {
            title: translate('text_1783980718114wkor6aysepe'),
            link: generatePath(PRODUCT_DETAILS_ROUTE, {
              productId: productId as string,
              tab: ProductDetailsTabsOptionsEnum.filters,
            }),
            content: product ? (
              <DetailsPage.Container className="pb-0 pt-6">
                <ProductFilterPreview product={product} />
              </DetailsPage.Container>
            ) : null,
          },
          {
            title: translate('text_62442e40cea25600b0b6d85a'),
            link: generatePath(PRODUCT_DETAILS_ROUTE, {
              productId: productId as string,
              tab: ProductDetailsTabsOptionsEnum.plans,
            }),
            content: (
              <DetailsPage.Container className="flex-1 pb-0 pt-6">
                <CatalogPlansTabList scope={{ productId: productId as string }} />
              </DetailsPage.Container>
            ),
            hidden: !hasPermissions(['plansView']),
          },
          {
            title: translate('text_1747314141347qq6rasuxisl'),
            link: generatePath(PRODUCT_DETAILS_ROUTE, {
              productId: productId as string,
              tab: ProductDetailsTabsOptionsEnum.activityLogs,
            }),
            content: (
              <DetailsPage.Container className="flex-1 pb-0 pt-6">
                <ProductActivityLogs productId={productId} />
              </DetailsPage.Container>
            ),
            hidden: !isPremium || !hasPermissions(['auditLogsView']),
          },
        ]}
      />

      {activeTabContent}
    </>
  )
}

export default ProductDetails
