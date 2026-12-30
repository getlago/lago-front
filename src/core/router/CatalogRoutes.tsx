import { FeatureFlagEnum } from '~/generated/graphql'

import { CustomRouteObject } from './types'
import { lazyLoad } from './utils'

const ProductCatalog = lazyLoad(() => import('~/pages/catalog/ProductCatalog'))
const ProductCategoryDetails = lazyLoad(
  () => import('~/pages/catalog/details/ProductCategoryDetails'),
)
const ProductDetails = lazyLoad(() => import('~/pages/catalog/details/ProductDetails'))
const ProductFilterDetails = lazyLoad(() => import('~/pages/catalog/details/ProductFilterDetails'))
const RateCardDetails = lazyLoad(() => import('~/pages/catalog/details/RateCardDetails'))
const RateCardRateDetails = lazyLoad(() => import('~/pages/catalog/details/RateCardRateDetails'))
const CatalogPlansList = lazyLoad(() => import('~/pages/catalog/CatalogPlansList'))
const CatalogPlanDetails = lazyLoad(() => import('~/pages/catalog/details/CatalogPlanDetails'))
const CatalogPlanRateCardDetails = lazyLoad(
  () => import('~/pages/catalog/details/CatalogPlanRateCardDetails'),
)
const CatalogPlanRateCardPhaseDetails = lazyLoad(
  () => import('~/pages/catalog/details/CatalogPlanRateCardPhaseDetails'),
)
const CatalogPlanWalletDetails = lazyLoad(
  () => import('~/pages/catalog/details/CatalogPlanWalletDetails'),
)
const CatalogPlanWalletAlertDetails = lazyLoad(
  () => import('~/pages/catalog/details/CatalogPlanWalletAlertDetails'),
)
const CatalogPlanWalletCreditAllocationDetails = lazyLoad(
  () => import('~/pages/catalog/details/CatalogPlanWalletCreditAllocationDetails'),
)

export const PRODUCT_CATALOG_ROUTE = '/product-catalog'
export const PRODUCT_CATALOG_TAB_ROUTE = '/product-catalog/:tab'
export const PRODUCT_CATEGORY_DETAILS_ROUTE =
  '/product-catalog/product-categories/:productCategoryId/:tab'
export const PRODUCT_DETAILS_ROUTE = '/product-catalog/products/:productId/:tab'
export const PRODUCT_FILTER_DETAILS_ROUTE = '/product-catalog/product-filters/:productFilterId/:tab'
export const RATE_CARD_DETAILS_ROUTE = '/product-catalog/rate-cards/:rateCardId/:tab'
export const RATE_CARD_RATE_DETAILS_ROUTE =
  '/product-catalog/rate-cards/:rateCardId/rates/:rateId/:tab'
export const PLAN_PRICING_ROUTE = '/plan-pricing'
export const CATALOG_PLAN_DETAILS_ROUTE = '/plan-pricing/:catalogPlanId/:tab'
export const CATALOG_PLAN_DETAILS_SECTION_ROUTE = '/plan-pricing/:catalogPlanId/overview/:section'
export const CATALOG_PLAN_RATE_CARD_DETAILS_ROUTE =
  '/plan-pricing/:catalogPlanId/rate-cards/:appliedRateCardId'
export const CATALOG_PLAN_RATE_CARD_DETAILS_TAB_ROUTE =
  '/plan-pricing/:catalogPlanId/rate-cards/:appliedRateCardId/:tab'
export const CATALOG_PLAN_WALLET_DETAILS_ROUTE = '/plan-pricing/:catalogPlanId/wallets/:walletId'
export const CATALOG_PLAN_WALLET_DETAILS_TAB_ROUTE =
  '/plan-pricing/:catalogPlanId/wallets/:walletId/:tab'
export const CATALOG_PLAN_WALLET_DETAILS_SECTION_ROUTE =
  '/plan-pricing/:catalogPlanId/wallets/:walletId/overview/:section'
export const CATALOG_PLAN_WALLET_ALERT_DETAILS_ROUTE =
  '/plan-pricing/:catalogPlanId/wallets/:walletId/alerts/:alertId'
export const CATALOG_PLAN_WALLET_CREDIT_ALLOCATION_DETAILS_ROUTE =
  '/plan-pricing/:catalogPlanId/wallets/:walletId/credit-allocations/:creditAllocationId'
export const CATALOG_PLAN_WALLET_CREDIT_ALLOCATION_DETAILS_TAB_ROUTE =
  '/plan-pricing/:catalogPlanId/wallets/:walletId/credit-allocations/:creditAllocationId/:tab'
export const CATALOG_PLAN_RATE_CARD_PHASE_DETAILS_ROUTE =
  '/plan-pricing/:catalogPlanId/rate-cards/:appliedRateCardId/phases/:phaseId'
export const CATALOG_PLAN_RATE_CARD_PHASE_DETAILS_TAB_ROUTE =
  '/plan-pricing/:catalogPlanId/rate-cards/:appliedRateCardId/phases/:phaseId/:tab'

export const catalogRoutes: CustomRouteObject[] = [
  {
    path: [PRODUCT_CATEGORY_DETAILS_ROUTE],
    private: true,
    element: <ProductCategoryDetails />,
    permissions: ['productsView'],
  },
  {
    path: [PRODUCT_DETAILS_ROUTE],
    private: true,
    element: <ProductDetails />,
    permissions: ['productsView'],
  },
  {
    path: [PRODUCT_FILTER_DETAILS_ROUTE],
    private: true,
    element: <ProductFilterDetails />,
    permissions: ['productsView'],
  },
  {
    path: RATE_CARD_RATE_DETAILS_ROUTE,
    private: true,
    element: <RateCardRateDetails />,
    permissions: ['rateCardsView'],
  },
  {
    path: RATE_CARD_DETAILS_ROUTE,
    private: true,
    element: <RateCardDetails />,
    permissions: ['rateCardsView'],
  },
  {
    path: [PRODUCT_CATALOG_ROUTE, PRODUCT_CATALOG_TAB_ROUTE],
    private: true,
    element: <ProductCatalog />,
    permissionsOr: ['productsView', 'rateCardsView'],
  },
  {
    path: [
      CATALOG_PLAN_RATE_CARD_PHASE_DETAILS_ROUTE,
      CATALOG_PLAN_RATE_CARD_PHASE_DETAILS_TAB_ROUTE,
    ],
    private: true,
    element: <CatalogPlanRateCardPhaseDetails />,
    permissions: ['plansView'],
    featureFlag: FeatureFlagEnum.ProductCatalog,
  },
  {
    path: [CATALOG_PLAN_RATE_CARD_DETAILS_ROUTE, CATALOG_PLAN_RATE_CARD_DETAILS_TAB_ROUTE],
    private: true,
    element: <CatalogPlanRateCardDetails />,
    permissions: ['plansView'],
    featureFlag: FeatureFlagEnum.ProductCatalog,
  },
  {
    path: CATALOG_PLAN_WALLET_ALERT_DETAILS_ROUTE,
    private: true,
    element: <CatalogPlanWalletAlertDetails />,
    permissions: ['plansView'],
    featureFlag: FeatureFlagEnum.CatalogWallets,
  },
  {
    path: [
      CATALOG_PLAN_WALLET_CREDIT_ALLOCATION_DETAILS_ROUTE,
      CATALOG_PLAN_WALLET_CREDIT_ALLOCATION_DETAILS_TAB_ROUTE,
    ],
    private: true,
    element: <CatalogPlanWalletCreditAllocationDetails />,
    permissions: ['plansView'],
    featureFlag: FeatureFlagEnum.CatalogWallets,
  },
  {
    path: [
      CATALOG_PLAN_WALLET_DETAILS_SECTION_ROUTE,
      CATALOG_PLAN_WALLET_DETAILS_TAB_ROUTE,
      CATALOG_PLAN_WALLET_DETAILS_ROUTE,
    ],
    private: true,
    element: <CatalogPlanWalletDetails />,
    permissions: ['plansView'],
    featureFlag: FeatureFlagEnum.CatalogWallets,
  },
  {
    path: [CATALOG_PLAN_DETAILS_SECTION_ROUTE, CATALOG_PLAN_DETAILS_ROUTE],
    private: true,
    element: <CatalogPlanDetails />,
    permissions: ['plansView'],
    featureFlag: FeatureFlagEnum.ProductCatalog,
  },
  {
    path: [PLAN_PRICING_ROUTE],
    private: true,
    element: <CatalogPlansList />,
    permissions: ['plansView'],
    featureFlag: FeatureFlagEnum.ProductCatalog,
  },
]
