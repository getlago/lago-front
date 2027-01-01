import { ProductForComboboxData } from '~/components/products/buildProductsComboboxData'
import {
  AggregationTypeEnum,
  ContractAlertTypeEnum,
  ContractAlertWindowTypeEnum,
  ProductTypeEnum,
} from '~/generated/graphql'

import { isLifetimeUnitsUnsupported } from './alertWindow'

export const PRODUCT_SCOPE_TYPE = 'product'

type ScopeFilter = { code: string; name: string; invoiceDisplayName?: string | null }

type AppliedRateCardForScope = {
  product: ProductForComboboxData & {
    productType: ProductTypeEnum
    billableMetric?: { aggregationType: AggregationTypeEnum; recurring: boolean } | null
  }
  rateCard: { productFilter?: ScopeFilter | null }
}

type AlertScope = {
  product: ProductForComboboxData
  productFilters?: ScopeFilter[] | null
}

export type ContractScopeOptions = {
  products: ProductForComboboxData[]
  filtersByProduct: Record<string, ScopeFilter[]>
}

export type ContractAlertScopeOptions = ContractScopeOptions & {
  lifetimeUnsupportedProductCodes: Set<string>
}

const addFilter = (
  filtersByProduct: Record<string, ScopeFilter[]>,
  productCode: string,
  filter: ScopeFilter,
): void => {
  const filters = filtersByProduct[productCode] ?? []

  if (!filters.some(({ code }) => code === filter.code)) {
    filtersByProduct[productCode] = [...filters, filter]
  }
}

export const deriveContractScopeOptions = (
  appliedRateCards: AppliedRateCardForScope[],
  ownScope?: AlertScope,
  productTypes: ProductTypeEnum[] = [ProductTypeEnum.Metered],
): ContractAlertScopeOptions => {
  const products: ProductForComboboxData[] = []
  const filtersByProduct: Record<string, ScopeFilter[]> = {}
  const lifetimeUnsupportedProductCodes = new Set<string>()

  const addProduct = (product: ProductForComboboxData): void => {
    if (!products.some(({ code }) => code === product.code)) products.push(product)
  }

  appliedRateCards.forEach(({ product, rateCard }) => {
    if (!productTypes.includes(product.productType)) return

    addProduct(product)
    if (rateCard.productFilter) addFilter(filtersByProduct, product.code, rateCard.productFilter)
    if (product.billableMetric && isLifetimeUnitsUnsupported(product.billableMetric)) {
      lifetimeUnsupportedProductCodes.add(product.code)
    }
  })

  if (ownScope) {
    addProduct(ownScope.product)
    ownScope.productFilters?.forEach((productFilter) =>
      addFilter(filtersByProduct, ownScope.product.code, productFilter),
    )
  }

  return { products, filtersByProduct, lifetimeUnsupportedProductCodes }
}

export type ScopeKeyAlert = {
  alertType: string
  windowType: ContractAlertWindowTypeEnum
}

type ScopeKeyInput = ScopeKeyAlert & {
  productCode?: string | null
  productFilterCode?: string | null
  withProductFilters: boolean
}

// Mirrors the API unique index `idx_contract_alerts_scope_window_unique`.
export const toScopeKey = ({
  alertType,
  windowType,
  productCode,
  productFilterCode,
  withProductFilters,
}: ScopeKeyInput): string =>
  [
    alertType,
    windowType,
    productCode || 'null',
    productFilterCode || 'null',
    String(withProductFilters),
  ].join('|')

type ExistingAlertScope = {
  alertType: ContractAlertTypeEnum
  window: { type: ContractAlertWindowTypeEnum }
  scope: Array<{
    withProductFilters?: boolean | null
    product: { code: string }
    productFilters?: Array<{ code: string }> | null
  }>
}

export const getTakenScopeKeys = (alerts: ExistingAlertScope[]): Set<string> =>
  new Set(
    alerts.map(({ alertType, window, scope: [entry] }) =>
      toScopeKey({
        alertType,
        windowType: window.type,
        productCode: entry?.product.code,
        productFilterCode: entry?.productFilters?.[0]?.code,
        withProductFilters: !!entry?.withProductFilters,
      }),
    ),
  )

export const isFilterDisabled = (
  takenKeys: Set<string>,
  alert: ScopeKeyAlert,
  productCode: string,
  productFilterCode: string,
): boolean =>
  takenKeys.has(toScopeKey({ ...alert, productCode, productFilterCode, withProductFilters: false }))

export const isProductDisabled = (
  takenKeys: Set<string>,
  alert: ScopeKeyAlert,
  productCode: string,
  filterCodes: string[],
): boolean => {
  const isProductOnlyTaken = takenKeys.has(
    toScopeKey({ ...alert, productCode, withProductFilters: false }),
  )
  const isAllFiltersTaken = takenKeys.has(
    toScopeKey({ ...alert, productCode, withProductFilters: true }),
  )

  if (!filterCodes.length) return isProductOnlyTaken || isAllFiltersTaken

  return (
    isProductOnlyTaken &&
    isAllFiltersTaken &&
    filterCodes.every((filterCode) => isFilterDisabled(takenKeys, alert, productCode, filterCode))
  )
}

export const getLockedWithProductFilters = (
  takenKeys: Set<string>,
  alert: ScopeKeyAlert,
  productCode: string,
  filterCodes: string[],
): boolean | undefined => {
  if (!filterCodes.length) return false

  const isProductOnlyTaken = takenKeys.has(
    toScopeKey({ ...alert, productCode, withProductFilters: false }),
  )
  const isAllFiltersTaken = takenKeys.has(
    toScopeKey({ ...alert, productCode, withProductFilters: true }),
  )

  if (isAllFiltersTaken) return false
  if (isProductOnlyTaken) return true

  return undefined
}

export const isWholeContractTaken = (
  takenKeys: Set<string>,
  windowType: ContractAlertWindowTypeEnum,
): boolean =>
  takenKeys.has(
    toScopeKey({
      alertType: ContractAlertTypeEnum.UsageAmount,
      windowType,
      withProductFilters: false,
    }),
  )
