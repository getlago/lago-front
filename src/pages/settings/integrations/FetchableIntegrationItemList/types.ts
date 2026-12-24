import {
  InputMaybe,
  MappableTypeEnum,
  useGetAddOnsForAnrokItemsListLazyQuery,
  useGetAddOnsForAvalaraItemsListLazyQuery,
  useGetAddOnsForFonoaItemsListLazyQuery,
  useGetAddOnsForNetsuiteItemsListLazyQuery,
  useGetAddOnsForQuickbooksItemsListLazyQuery,
  useGetAddOnsForXeroItemsListLazyQuery,
  useGetBillableMetricsForAnrokItemsListLazyQuery,
  useGetBillableMetricsForAvalaraItemsListLazyQuery,
  useGetBillableMetricsForFonoaItemsListLazyQuery,
  useGetBillableMetricsForNetsuiteItemsListLazyQuery,
  useGetBillableMetricsForQuickbooksItemsListLazyQuery,
  useGetBillableMetricsForXeroItemsListLazyQuery,
  useGetProductsForAnrokItemsListLazyQuery,
  useGetProductsForAvalaraItemsListLazyQuery,
  useGetProductsForFonoaItemsListLazyQuery,
  useGetTaxesForXeroItemsListLazyQuery,
} from '~/generated/graphql'
import {
  FetchableIntegrationItemsListData,
  MappableIntegrationProvider,
  OpenMappableIntegrationMapItemDrawer,
} from '~/pages/settings/integrations/common'

type SupportedMappableType =
  | MappableTypeEnum.AddOn
  | MappableTypeEnum.BillableMetric
  | MappableTypeEnum.Product
  | MappableTypeEnum.Tax

export type FetchMoreFunction = ReturnType<
  | typeof useGetAddOnsForNetsuiteItemsListLazyQuery
  | typeof useGetBillableMetricsForNetsuiteItemsListLazyQuery
  | typeof useGetAddOnsForAnrokItemsListLazyQuery
  | typeof useGetBillableMetricsForAnrokItemsListLazyQuery
  | typeof useGetAddOnsForAvalaraItemsListLazyQuery
  | typeof useGetBillableMetricsForAvalaraItemsListLazyQuery
  | typeof useGetAddOnsForFonoaItemsListLazyQuery
  | typeof useGetBillableMetricsForFonoaItemsListLazyQuery
  | typeof useGetAddOnsForXeroItemsListLazyQuery
  | typeof useGetBillableMetricsForXeroItemsListLazyQuery
  | typeof useGetAddOnsForQuickbooksItemsListLazyQuery
  | typeof useGetBillableMetricsForQuickbooksItemsListLazyQuery
  | typeof useGetProductsForAnrokItemsListLazyQuery
  | typeof useGetProductsForAvalaraItemsListLazyQuery
  | typeof useGetProductsForFonoaItemsListLazyQuery
  | typeof useGetTaxesForXeroItemsListLazyQuery
>[1]['fetchMore']

export type FetchIntegrationItemsListProps = {
  integrationId: string
  data: FetchableIntegrationItemsListData
  fetchMore: FetchMoreFunction
  hasError: boolean
  searchTerm: InputMaybe<string> | undefined
  isLoading: boolean
  openIntegrationMapItemDrawer: OpenMappableIntegrationMapItemDrawer
  createRoute: string
  mappableType: SupportedMappableType
  provider: MappableIntegrationProvider
  firstColumnName?: string
}

export type FetchableIntegrationItemErrorProps = {
  hasSearchTerm: boolean
}

export type FetchableIntegrationItemEmptyProps = {
  hasSearchTerm: boolean
  type: SupportedMappableType
  createRoute: string
}
