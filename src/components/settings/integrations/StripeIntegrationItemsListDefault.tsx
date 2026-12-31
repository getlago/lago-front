import { gql } from '@apollo/client'

import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import { MappingTypeEnum, StripeIntegrationItemsListDefaultFragment } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { OpenMappableIntegrationMapItemDrawer } from '~/pages/settings/integrations/common'
import { STRIPE_MAPPING_PROVIDER } from '~/pages/settings/integrations/common/const'
import {
  IntegrationItem,
  IntegrationItemsTable,
} from '~/pages/settings/integrations/IntegrationItem'
import ErrorImage from '~/public/images/maneki/error.svg'

gql`
  fragment StripeIntegrationItemsListDefault on CollectionMapping {
    id
    mappingType
    externalId
    externalAccountCode
    externalName
    billingEntityId
  }
`

// Stripe takes one mapping besides the products: the product of the prepaid credits.
const DEFAULT_ITEMS: Array<
  Pick<IntegrationItem, 'id' | 'icon' | 'mappingType'> & {
    labelKey: string
    descriptionKey: string
  }
> = [
  {
    id: 'prepaid-credit',
    icon: 'coupon',
    labelKey: 'text_637ccf8133d2c9a7d11ce6e1',
    descriptionKey: 'text_6630e3210c13c500cd398eb0',
    mappingType: MappingTypeEnum.PrepaidCredit,
  },
]

type StripeIntegrationItemsListDefaultProps = {
  defaultItems: StripeIntegrationItemsListDefaultFragment[] | undefined
  hasError: boolean
  integrationId: string
  isLoading: boolean
  openIntegrationMapItemDrawer?: OpenMappableIntegrationMapItemDrawer
}

const StripeIntegrationItemsListDefault = ({
  defaultItems,
  hasError,
  integrationId,
  isLoading,
  openIntegrationMapItemDrawer,
}: StripeIntegrationItemsListDefaultProps) => {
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
      items={defaultListToDisplay}
      provider={STRIPE_MAPPING_PROVIDER}
      isLoading={isLoading}
      displayBillingEntities={false}
      openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
    />
  )
}

export default StripeIntegrationItemsListDefault
