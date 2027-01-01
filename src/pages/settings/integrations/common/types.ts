import { GraphQLFormattedError } from 'graphql'

import { PickEnum } from '~/core/types/pickEnum.type'
import {
  AnrokIntegrationItemsListDefaultFragment,
  AvalaraIntegrationItemsListDefaultFragment,
  CurrencyMappingItem,
  FonoaIntegrationItemsListDefaultFragment,
  GetAddOnsForAnrokItemsListQuery,
  GetAddOnsForAvalaraItemsListQuery,
  GetAddOnsForFonoaItemsListQuery,
  GetAddOnsForNetsuiteItemsListQuery,
  GetAddOnsForQuickbooksItemsListQuery,
  GetAddOnsForXeroItemsListQuery,
  GetBillableMetricsForAnrokItemsListQuery,
  GetBillableMetricsForAvalaraItemsListQuery,
  GetBillableMetricsForFonoaItemsListQuery,
  GetBillableMetricsForNetsuiteItemsListQuery,
  GetBillableMetricsForQuickbooksItemsListQuery,
  GetBillableMetricsForXeroItemsListQuery,
  GetProductsForAnrokItemsListQuery,
  GetProductsForAvalaraItemsListQuery,
  GetProductsForFonoaItemsListQuery,
  GetProductsForStripeItemsListQuery,
  GetTaxesForXeroItemsListQuery,
  IntegrationTypeEnum,
  MappableTypeEnum,
  MappingTypeEnum,
  NetsuiteIntegrationAdditionalItemsListFragment,
  NetsuiteIntegrationItemsListDefaultFragment,
  QuickbooksIntegrationItemsListDefaultFragment,
  StripeIntegrationItemsListDefaultFragment,
  useCreateAnrokIntegrationCollectionMappingMutation,
  useCreateAnrokIntegrationMappingMutation,
  useCreateAvalaraIntegrationCollectionMappingMutation,
  useCreateAvalaraIntegrationMappingMutation,
  useCreateFonoaIntegrationCollectionMappingMutation,
  useCreateFonoaIntegrationMappingMutation,
  useCreateNetsuiteIntegrationCollectionMappingMutation,
  useCreateNetsuiteIntegrationMappingMutation,
  useCreateQuickbooksIntegrationCollectionMappingMutation,
  useCreateQuickbooksIntegrationMappingMutation,
  useCreateStripeIntegrationCollectionMappingMutation,
  useCreateStripeIntegrationMappingMutation,
  useCreateXeroIntegrationCollectionMappingMutation,
  useCreateXeroIntegrationMappingMutation,
  useDeleteAnrokIntegrationCollectionMappingMutation,
  useDeleteAnrokIntegrationMappingMutation,
  useDeleteAvalaraIntegrationCollectionMappingMutation,
  useDeleteAvalaraIntegrationMappingMutation,
  useDeleteFonoaIntegrationCollectionMappingMutation,
  useDeleteFonoaIntegrationMappingMutation,
  useDeleteNetsuiteIntegrationCollectionMappingMutation,
  useDeleteNetsuiteIntegrationMappingMutation,
  useDeleteQuickbooksIntegrationCollectionMappingMutation,
  useDeleteQuickbooksIntegrationMappingMutation,
  useDeleteStripeIntegrationCollectionMappingMutation,
  useDeleteStripeIntegrationMappingMutation,
  useDeleteXeroIntegrationCollectionMappingMutation,
  useDeleteXeroIntegrationMappingMutation,
  useUpdateAnrokIntegrationCollectionMappingMutation,
  useUpdateAnrokIntegrationMappingMutation,
  useUpdateAvalaraIntegrationCollectionMappingMutation,
  useUpdateAvalaraIntegrationMappingMutation,
  useUpdateFonoaIntegrationCollectionMappingMutation,
  useUpdateFonoaIntegrationMappingMutation,
  useUpdateNetsuiteIntegrationCollectionMappingMutation,
  useUpdateNetsuiteIntegrationMappingMutation,
  useUpdateQuickbooksIntegrationCollectionMappingMutation,
  useUpdateQuickbooksIntegrationMappingMutation,
  useUpdateStripeIntegrationCollectionMappingMutation,
  useUpdateStripeIntegrationMappingMutation,
  useUpdateXeroIntegrationCollectionMappingMutation,
  useUpdateXeroIntegrationMappingMutation,
  XeroIntegrationItemsListDefaultFragment,
} from '~/generated/graphql'

import { STRIPE_MAPPING_PROVIDER } from './const'

export type FetchableIntegrationItemsListData =
  | GetAddOnsForNetsuiteItemsListQuery['addOns']
  | GetBillableMetricsForNetsuiteItemsListQuery['billableMetrics']
  | GetAddOnsForAnrokItemsListQuery['addOns']
  | GetBillableMetricsForAnrokItemsListQuery['billableMetrics']
  | GetAddOnsForAvalaraItemsListQuery['addOns']
  | GetBillableMetricsForAvalaraItemsListQuery['billableMetrics']
  | GetAddOnsForFonoaItemsListQuery['addOns']
  | GetBillableMetricsForFonoaItemsListQuery['billableMetrics']
  | GetAddOnsForXeroItemsListQuery['addOns']
  | GetBillableMetricsForXeroItemsListQuery['billableMetrics']
  | GetAddOnsForQuickbooksItemsListQuery['addOns']
  | GetBillableMetricsForQuickbooksItemsListQuery['billableMetrics']
  | GetProductsForAnrokItemsListQuery['products']
  | GetProductsForAvalaraItemsListQuery['products']
  | GetProductsForFonoaItemsListQuery['products']
  | GetProductsForStripeItemsListQuery['products']
  | GetTaxesForXeroItemsListQuery['taxes']
  | undefined

export type MappableIntegrationProvider = PickEnum<
  IntegrationTypeEnum,
  | IntegrationTypeEnum.Anrok
  | IntegrationTypeEnum.Avalara
  | IntegrationTypeEnum.Fonoa
  | IntegrationTypeEnum.Netsuite
  | IntegrationTypeEnum.Quickbooks
  | IntegrationTypeEnum.Xero
>

// Stripe has no integration type in the API: its list and its drawer go by a key of their own.
export type MappingListProvider = MappableIntegrationProvider | typeof STRIPE_MAPPING_PROVIDER

export type ItemMapping =
  | NonNullable<
      NonNullable<FetchableIntegrationItemsListData>['collection'][0]['integrationMappings']
    >[0]
  | AnrokIntegrationItemsListDefaultFragment
  | NetsuiteIntegrationItemsListDefaultFragment
  | AvalaraIntegrationItemsListDefaultFragment
  | FonoaIntegrationItemsListDefaultFragment
  | XeroIntegrationItemsListDefaultFragment
  | QuickbooksIntegrationItemsListDefaultFragment
  | StripeIntegrationItemsListDefaultFragment
  | NetsuiteIntegrationAdditionalItemsListFragment

export type BillingEntityForIntegrationMapping = {
  id: string | null
  key: string
  name: string
}

export type ItemMappingForTaxMapping = {
  itemId: string | null
  itemExternalId: string | null
  itemExternalName?: string
  itemExternalCode?: string
  taxCode: string | null
  taxNexus: string | null
  taxType: string | null
}

export type ItemMappingForNonTaxMapping = {
  itemId: string | null
  itemExternalId: string | null
  itemExternalName?: string
  itemExternalCode?: string
}

export type ItemMappingForMappable = {
  itemId: string | null
  itemExternalId: string | null
  itemExternalName?: string
  itemExternalCode?: string
  lagoMappableId: string
  lagoMappableName: string
}

export type ItemMappingForCurrenciesMapping = {
  itemId: string | null
  currencies: Array<CurrencyMappingItem>
}

export type ItemMappingPerBillingEntity = Record<
  'default' | string,
  | ItemMappingForTaxMapping
  | ItemMappingForNonTaxMapping
  | ItemMappingForMappable
  | ItemMappingForCurrenciesMapping
>

export type MappableIntegrationMapItemDrawerData = {
  type: MappingTypeEnum | MappableTypeEnum
  integrationId: string
  billingEntities: Array<BillingEntityForIntegrationMapping>
  itemMappings: ItemMappingPerBillingEntity
}

export type OpenMappableIntegrationMapItemDrawer = (
  drawerData: MappableIntegrationMapItemDrawerData,
) => void

export type CreateUpdateDeleteSuccessAnswer =
  | {
      success: true
      appliedMapping?:
        ItemMappingForTaxMapping | ItemMappingForNonTaxMapping | ItemMappingForMappable
    }
  | { success: false; errors: readonly GraphQLFormattedError[] }
  | { success: false; reasons: readonly string[] }

export type CreateUpdateDeleteFunctions = {
  createCollectionMapping:
    | ReturnType<typeof useCreateAnrokIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useCreateAvalaraIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useCreateFonoaIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useCreateNetsuiteIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useCreateXeroIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useCreateQuickbooksIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useCreateStripeIntegrationCollectionMappingMutation>[0]
  createMapping:
    | ReturnType<typeof useCreateAnrokIntegrationMappingMutation>[0]
    | ReturnType<typeof useCreateAvalaraIntegrationMappingMutation>[0]
    | ReturnType<typeof useCreateFonoaIntegrationMappingMutation>[0]
    | ReturnType<typeof useCreateNetsuiteIntegrationMappingMutation>[0]
    | ReturnType<typeof useCreateXeroIntegrationMappingMutation>[0]
    | ReturnType<typeof useCreateQuickbooksIntegrationMappingMutation>[0]
    | ReturnType<typeof useCreateStripeIntegrationMappingMutation>[0]
  deleteCollectionMapping:
    | ReturnType<typeof useDeleteAnrokIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useDeleteAvalaraIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useDeleteFonoaIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useDeleteNetsuiteIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useDeleteXeroIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useDeleteQuickbooksIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useDeleteStripeIntegrationCollectionMappingMutation>[0]
  deleteMapping:
    | ReturnType<typeof useDeleteAnrokIntegrationMappingMutation>[0]
    | ReturnType<typeof useDeleteAvalaraIntegrationMappingMutation>[0]
    | ReturnType<typeof useDeleteFonoaIntegrationMappingMutation>[0]
    | ReturnType<typeof useDeleteNetsuiteIntegrationMappingMutation>[0]
    | ReturnType<typeof useDeleteXeroIntegrationMappingMutation>[0]
    | ReturnType<typeof useDeleteQuickbooksIntegrationMappingMutation>[0]
    | ReturnType<typeof useDeleteStripeIntegrationMappingMutation>[0]
  updateCollectionMapping:
    | ReturnType<typeof useUpdateAnrokIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useUpdateAvalaraIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useUpdateFonoaIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useUpdateNetsuiteIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useUpdateXeroIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useUpdateQuickbooksIntegrationCollectionMappingMutation>[0]
    | ReturnType<typeof useUpdateStripeIntegrationCollectionMappingMutation>[0]
  updateMapping:
    | ReturnType<typeof useUpdateAnrokIntegrationMappingMutation>[0]
    | ReturnType<typeof useUpdateAvalaraIntegrationMappingMutation>[0]
    | ReturnType<typeof useUpdateFonoaIntegrationMappingMutation>[0]
    | ReturnType<typeof useUpdateNetsuiteIntegrationMappingMutation>[0]
    | ReturnType<typeof useUpdateXeroIntegrationMappingMutation>[0]
    | ReturnType<typeof useUpdateQuickbooksIntegrationMappingMutation>[0]
    | ReturnType<typeof useUpdateStripeIntegrationMappingMutation>[0]
}

export type AvalaraAndAnrokParameters = {
  externalId: string | undefined
  externalName: string | undefined
}

export type NetsuiteParameters = {
  externalId: string | undefined
  externalName: string | undefined
  externalAccountCode: string | undefined
  taxCode: string | undefined
  taxNexus: string | undefined
  taxType: string | undefined
}

export type XeroParameters = {
  externalId: string | undefined
  externalName: string | undefined
  externalAccountCode: string | undefined
}
