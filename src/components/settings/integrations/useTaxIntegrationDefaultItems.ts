import { FeatureFlagEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { type IntegrationItem } from '~/pages/settings/integrations/IntegrationItem'

type UseTaxIntegrationDefaultItemsParams = {
  defaultItems: IntegrationItem['integrationMappings']
  canViewLegacyMappings: boolean
}

export const useTaxIntegrationDefaultItems = ({
  defaultItems,
  canViewLegacyMappings,
}: UseTaxIntegrationDefaultItemsParams): IntegrationItem[] => {
  const { translate } = useInternationalization()
  const { hasFeatureFlag } = useOrganizationInfos()
  const canViewPrepaidCreditMapping =
    hasFeatureFlag(FeatureFlagEnum.ProductCatalog) && hasFeatureFlag(FeatureFlagEnum.CatalogWallets)

  const items: IntegrationItem[] = [
    {
      id: 'fallback-item',
      icon: 'box',
      label: translate('text_6630e3210c13c500cd398e98'),
      description: translate('text_6630e3210c13c500cd398e99'),
      mappingType: MappingTypeEnum.FallbackItem,
      integrationMappings: defaultItems,
    },
    {
      id: 'subscription-fee',
      icon: 'board',
      label: translate('text_6630e3210c13c500cd398ea2'),
      description: translate('text_6630e3210c13c500cd398ea3'),
      mappingType: MappingTypeEnum.SubscriptionFee,
      integrationMappings: defaultItems,
    },
    {
      id: 'minimum-commitment',
      icon: 'board',
      label: translate('text_6630e3210c13c500cd398ea5'),
      description: translate('text_6630e3210c13c500cd398ea3'),
      mappingType: MappingTypeEnum.MinimumCommitment,
      integrationMappings: defaultItems,
    },
    {
      id: 'prepaid-credit',
      icon: 'coupon',
      label: translate('text_637ccf8133d2c9a7d11ce6e1'),
      description: translate('text_6630e3210c13c500cd398eb0'),
      mappingType: MappingTypeEnum.PrepaidCredit,
      integrationMappings: defaultItems,
    },
  ]

  const isItemVisible = ({ mappingType }: IntegrationItem): boolean => {
    if (mappingType === MappingTypeEnum.FallbackItem) return true
    if (mappingType === MappingTypeEnum.PrepaidCredit) return canViewPrepaidCreditMapping

    return canViewLegacyMappings
  }

  return items.filter(isItemVisible)
}
