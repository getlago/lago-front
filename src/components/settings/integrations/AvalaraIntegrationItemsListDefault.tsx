import { gql } from '@apollo/client'

import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import {
  AvalaraIntegrationItemsListDefaultFragment,
  IntegrationTypeEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { OpenMappableIntegrationMapItemDrawer } from '~/pages/settings/integrations/common'
import { IntegrationItemsTable } from '~/pages/settings/integrations/IntegrationItem'
import ErrorImage from '~/public/images/maneki/error.svg'

import { useTaxIntegrationDefaultItems } from './useTaxIntegrationDefaultItems'

gql`
  fragment AvalaraIntegrationItemsListDefault on CollectionMapping {
    id
    mappingType
    externalId
    externalAccountCode
    externalName
    billingEntityId
  }
`

type AvalaraIntegrationItemsListDefaultProps = {
  defaultItems: AvalaraIntegrationItemsListDefaultFragment[] | undefined
  hasError: boolean
  integrationId: string
  isLoading: boolean
  openIntegrationMapItemDrawer: OpenMappableIntegrationMapItemDrawer
  canViewLegacyMappings: boolean
}

const AvalaraIntegrationItemsListDefault = ({
  defaultItems,
  hasError,
  integrationId,
  isLoading,
  openIntegrationMapItemDrawer,
  canViewLegacyMappings,
}: AvalaraIntegrationItemsListDefaultProps) => {
  const { translate } = useInternationalization()
  const defaultListToDisplay = useTaxIntegrationDefaultItems({
    defaultItems,
    canViewLegacyMappings,
  })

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

  return (
    <IntegrationItemsTable
      integrationId={integrationId}
      openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
      items={defaultListToDisplay}
      provider={IntegrationTypeEnum.Avalara}
      isLoading={isLoading}
    />
  )
}

export default AvalaraIntegrationItemsListDefault
