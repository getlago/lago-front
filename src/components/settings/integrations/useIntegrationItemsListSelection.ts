import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

import { FeatureFlagEnum, MappableTypeEnum } from '~/generated/graphql'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'

export const SelectedItemTypeEnum = {
  Default: 'Default',
  [MappableTypeEnum.AddOn]: 'AddOn',
  [MappableTypeEnum.BillableMetric]: 'BillableMetric',
  [MappableTypeEnum.Product]: 'Product',
} as const

export const SelectedItemTypeEnumTranslation = {
  Default: 'text_65281f686a80b400c8e2f6d1',
  [MappableTypeEnum.AddOn]: 'text_629728388c4d2300e2d3801a',
  [MappableTypeEnum.BillableMetric]: 'text_623b497ad05b960101be3438',
  [MappableTypeEnum.Product]: 'text_17831042398250iwa2xp8pba',
} as const

type SelectedItemType = keyof typeof SelectedItemTypeEnum

type UseIntegrationItemsListSelectionReturn = {
  selectedItemType: SelectedItemType
  setSelectedItemType: (itemType: SelectedItemType) => void
  canViewProducts: boolean
  canViewLegacyMappingTypes: boolean
  canViewPrepaidCreditMapping: boolean
}

export const useIntegrationItemsListSelection = (): UseIntegrationItemsListSelectionReturn => {
  const { hasFeatureFlag, loading: isOrganizationLoading } = useOrganizationInfos()
  const { hasPermissions } = usePermissions()
  const { loading: isCurrentUserLoading } = useCurrentUser()
  const hasProductCatalog = hasFeatureFlag(FeatureFlagEnum.ProductCatalog)
  const canViewProducts = hasProductCatalog && hasPermissions(['productsView'])
  const canViewLegacyMappingTypes = !isOrganizationLoading && !hasProductCatalog
  const canViewPrepaidCreditMapping =
    hasProductCatalog && hasFeatureFlag(FeatureFlagEnum.CatalogWallets)

  const [searchParams, setSearchParams] = useSearchParams({
    item_type: SelectedItemTypeEnum.Default,
  })
  const itemTypeFromSearchParams = searchParams.get('item_type')
  const initialItemType = Object.values(SelectedItemTypeEnum).includes(
    itemTypeFromSearchParams as SelectedItemType,
  )
    ? (itemTypeFromSearchParams as SelectedItemType)
    : SelectedItemTypeEnum.Default
  const [selectedItemType, setSelectedItemType] = useState<SelectedItemType>(initialItemType)

  useEffect(() => {
    // Replaces the history entry, so Back leaves the page instead of re-selecting the tab.
    setSearchParams({ item_type: selectedItemType }, { replace: true })
  }, [selectedItemType, setSearchParams])

  useEffect(() => {
    // `canViewProducts` depends on the membership permissions query, not just org
    // info: resetting before it resolves would bounce a permitted user off a
    // deep-linked Product tab.
    if (isOrganizationLoading || isCurrentUserLoading) return

    const isLegacyMappingType =
      selectedItemType === MappableTypeEnum.AddOn ||
      selectedItemType === MappableTypeEnum.BillableMetric

    if (
      (selectedItemType === MappableTypeEnum.Product && !canViewProducts) ||
      (isLegacyMappingType && hasProductCatalog)
    ) {
      setSelectedItemType(SelectedItemTypeEnum.Default)
    }
  }, [
    canViewProducts,
    hasProductCatalog,
    isOrganizationLoading,
    isCurrentUserLoading,
    selectedItemType,
  ])

  return {
    selectedItemType,
    setSelectedItemType,
    canViewProducts,
    canViewLegacyMappingTypes,
    canViewPrepaidCreditMapping,
  }
}
