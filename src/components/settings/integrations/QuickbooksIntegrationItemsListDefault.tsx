import { gql } from '@apollo/client'

import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import {
  IntegrationTypeEnum,
  MappingTypeEnum,
  QuickbooksIntegrationItemsListDefaultFragment,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { OpenMappableIntegrationMapItemDrawer } from '~/pages/settings/integrations/common'
import {
  IntegrationItem,
  IntegrationItemsTable,
} from '~/pages/settings/integrations/IntegrationItem'
import ErrorImage from '~/public/images/maneki/error.svg'

gql`
  fragment QuickbooksIntegrationItemsListDefault on CollectionMapping {
    id
    mappingType
    externalId
    externalAccountCode
    externalName
    billingEntityId
    taxCodeError
  }
`

// Every item gets the full list of collection mappings: each one picks its own type.
const DEFAULT_ITEMS: Array<
  Pick<IntegrationItem, 'id' | 'icon' | 'mappingType'> & {
    labelKey: string
    descriptionKey: string
  }
> = [
  {
    id: 'fallback-item',
    icon: 'box',
    labelKey: 'text_6630e3210c13c500cd398e98',
    descriptionKey: 'text_6630e3210c13c500cd398e99',
    mappingType: MappingTypeEnum.FallbackItem,
  },
  {
    id: 'coupon',
    icon: 'box',
    labelKey: 'text_637ccf8133d2c9a7d11ce705',
    descriptionKey: 'text_6630e3210c13c500cd398e9e',
    mappingType: MappingTypeEnum.Coupon,
  },
  {
    id: 'credit-note',
    icon: 'box',
    labelKey: 'text_66461ada56a84401188e8c63',
    descriptionKey: 'text_66461ada56a84401188e8c64',
    mappingType: MappingTypeEnum.CreditNote,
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
    id: 'tax',
    icon: 'box',
    labelKey: 'text_645bb193927b375079d28a8f',
    descriptionKey: 'text_6630e3210c13c500cd398eab',
    mappingType: MappingTypeEnum.Tax,
  },
  {
    id: 'account',
    icon: 'box',
    labelKey: 'text_6672ebb8b1b50be550eccbed',
    descriptionKey: 'text_6672ebb8b1b50be550eccbf0',
    mappingType: MappingTypeEnum.Account,
  },
  {
    id: 'refund-account',
    icon: 'box',
    labelKey: 'text_1796820514540dfxacjy334f',
    descriptionKey: 'text_1796820514540upuiiayd0wl',
    mappingType: MappingTypeEnum.RefundAccount,
  },
  {
    id: 'prepaid-credit',
    icon: 'coupon',
    labelKey: 'text_637ccf8133d2c9a7d11ce6e1',
    descriptionKey: 'text_6630e3210c13c500cd398eb0',
    mappingType: MappingTypeEnum.PrepaidCredit,
  },
]

type QuickbooksIntegrationItemsListDefaultProps = {
  defaultItems: QuickbooksIntegrationItemsListDefaultFragment[] | undefined
  hasError: boolean
  integrationId: string
  isLoading: boolean
  openIntegrationMapItemDrawer: OpenMappableIntegrationMapItemDrawer
}

const QuickbooksIntegrationItemsListDefault = ({
  defaultItems,
  hasError,
  integrationId,
  isLoading,
  openIntegrationMapItemDrawer,
}: QuickbooksIntegrationItemsListDefaultProps) => {
  const { translate } = useInternationalization()

  if (!isLoading && hasError) {
    return (
      <GenericPlaceholder
        title={translate('text_624451f920b6a500aab3761a')}
        subtitle={translate('text_624451f920b6a500aab3761e')}
        buttonTitle={translate('text_624451f920b6a500aab37622')}
        buttonVariant="primary"
        buttonAction={() => location.reload()}
        image={<ErrorImage width="136" height="104" />}
      />
    )
  }

  const defaultListToDisplay: Array<IntegrationItem> = DEFAULT_ITEMS.map(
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
      items={defaultListToDisplay}
      provider={IntegrationTypeEnum.Quickbooks}
      isLoading={isLoading}
    />
  )
}

export default QuickbooksIntegrationItemsListDefault
