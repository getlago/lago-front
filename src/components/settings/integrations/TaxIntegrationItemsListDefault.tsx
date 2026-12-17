import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import { FeatureFlagEnum, IntegrationTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { OpenMappableIntegrationMapItemDrawer } from '~/pages/settings/integrations/common'
import {
  type IntegrationItem,
  IntegrationItemsTable,
} from '~/pages/settings/integrations/IntegrationItem'
import ErrorImage from '~/public/images/maneki/error.svg'

export type TaxIntegrationItemsListDefaultProps = {
  defaultItems: IntegrationItem['integrationMappings']
  hasError: boolean
  integrationId: string
  isLoading: boolean
  openIntegrationMapItemDrawer: OpenMappableIntegrationMapItemDrawer
  canViewLegacyMappings: boolean
}

type TaxIntegrationProvider = IntegrationTypeEnum.Anrok | IntegrationTypeEnum.Avalara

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

  if (!isLoading && hasError) {
    return (
      <GenericPlaceholder
        title={translate('text_629728388c4d2300e2d380d5')}
        subtitle={translate('text_629728388c4d2300e2d380eb')}
        buttonTitle={translate('text_629728388c4d2300e2d38110')}
        buttonVariant="primary"
        buttonAction={() => location.reload()}
        image={<ErrorImage width="136" height="104" />}
      />
    )
  }

  const defaultListToDisplay: Array<IntegrationItem> = [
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

  return (
    <IntegrationItemsTable
      integrationId={integrationId}
      openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
      items={defaultListToDisplay.filter(isItemVisible)}
      provider={provider}
      isLoading={isLoading}
    />
  )
}

export default TaxIntegrationItemsListDefault
