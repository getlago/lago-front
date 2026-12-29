import { FeatureFlagEnum, IntegrationTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { OpenMappableIntegrationMapItemDrawer } from '~/pages/settings/integrations/common'
import FetchableIntegrationItemError from '~/pages/settings/integrations/FetchableIntegrationItemList/FetchableIntegrationItemError'
import {
  type IntegrationItem,
  IntegrationItemsTable,
} from '~/pages/settings/integrations/IntegrationItem'

type TaxIntegrationDefaultItem = Pick<IntegrationItem, 'id' | 'icon' | 'mappingType'> & {
  labelKey: string
  descriptionKey: string
}

const TAX_INTEGRATION_DEFAULT_ITEMS: TaxIntegrationDefaultItem[] = [
  {
    id: 'fallback-item',
    icon: 'box',
    labelKey: 'text_6630e3210c13c500cd398e98',
    descriptionKey: 'text_6630e3210c13c500cd398e99',
    mappingType: MappingTypeEnum.FallbackItem,
  },
  {
    id: 'subscription-fee',
    icon: 'board',
    labelKey: 'text_6630e3210c13c500cd398ea2',
    descriptionKey: 'text_6630e3210c13c500cd398ea3',
    mappingType: MappingTypeEnum.SubscriptionFee,
  },
  {
    id: 'minimum-commitment',
    icon: 'board',
    labelKey: 'text_6630e3210c13c500cd398ea5',
    descriptionKey: 'text_6630e3210c13c500cd398ea3',
    mappingType: MappingTypeEnum.MinimumCommitment,
  },
  {
    id: 'prepaid-credit',
    icon: 'coupon',
    labelKey: 'text_637ccf8133d2c9a7d11ce6e1',
    descriptionKey: 'text_6630e3210c13c500cd398eb0',
    mappingType: MappingTypeEnum.PrepaidCredit,
  },
]

export type TaxIntegrationItemsListDefaultProps = {
  defaultItems: IntegrationItem['integrationMappings']
  hasError: boolean
  integrationId: string
  isLoading: boolean
  openIntegrationMapItemDrawer: OpenMappableIntegrationMapItemDrawer
  canViewLegacyMappings: boolean
}

type TaxIntegrationProvider =
  IntegrationTypeEnum.Anrok | IntegrationTypeEnum.Avalara | IntegrationTypeEnum.Fonoa

const TaxIntegrationItemsListDefault = ({
  defaultItems,
  hasError,
  integrationId,
  isLoading,
  openIntegrationMapItemDrawer,
  canViewLegacyMappings,
  provider,
}: TaxIntegrationItemsListDefaultProps & { provider: TaxIntegrationProvider }) => {
  const { translate } = useInternationalization()
  const { hasFeatureFlag } = useOrganizationInfos()
  const canViewPrepaidCreditMapping =
    hasFeatureFlag(FeatureFlagEnum.ProductCatalog) && hasFeatureFlag(FeatureFlagEnum.CatalogWallets)

  if (!isLoading && hasError) return <FetchableIntegrationItemError hasSearchTerm={false} />

  const isItemVisible = ({ mappingType }: TaxIntegrationDefaultItem): boolean => {
    if (mappingType === MappingTypeEnum.FallbackItem) return true
    if (mappingType === MappingTypeEnum.PrepaidCredit) return canViewPrepaidCreditMapping

    return canViewLegacyMappings
  }

  const items: IntegrationItem[] = TAX_INTEGRATION_DEFAULT_ITEMS.filter(isItemVisible).map(
    ({ labelKey, descriptionKey, ...item }) => ({
      ...item,
      label: translate(labelKey),
      description: translate(descriptionKey),
      integrationMappings: defaultItems,
    }),
  )

  return (
    <IntegrationItemsTable
      integrationId={integrationId}
      openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
      items={items}
      provider={provider}
      isLoading={isLoading}
    />
  )
}

export default TaxIntegrationItemsListDefault
