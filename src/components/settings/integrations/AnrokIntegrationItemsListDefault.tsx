import { gql } from '@apollo/client'

import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import { AnrokIntegrationItemsListDefaultFragment, IntegrationTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { OpenMappableIntegrationMapItemDrawer } from '~/pages/settings/integrations/common'
import { IntegrationItemsTable } from '~/pages/settings/integrations/IntegrationItem'
import ErrorImage from '~/public/images/maneki/error.svg'

import { useTaxIntegrationDefaultItems } from './useTaxIntegrationDefaultItems'

gql`
  fragment AnrokIntegrationItemsListDefault on CollectionMapping {
    id
    mappingType
    externalId
    externalAccountCode
    externalName
    billingEntityId
  }
`

type AnrokIntegrationItemsListDefaultProps = {
  defaultItems: AnrokIntegrationItemsListDefaultFragment[] | undefined
  hasError: boolean
  integrationId: string
  isLoading: boolean
  openIntegrationMapItemDrawer: OpenMappableIntegrationMapItemDrawer
  canViewLegacyMappings: boolean
}

const AnrokIntegrationItemsListDefault = ({
  defaultItems,
  hasError,
  integrationId,
  isLoading,
  openIntegrationMapItemDrawer,
  canViewLegacyMappings,
}: AnrokIntegrationItemsListDefaultProps) => {
  const { translate } = useInternationalization()
  const defaultListToDisplay = useTaxIntegrationDefaultItems({
    defaultItems,
    canViewLegacyMappings,
  })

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

  return (
    <IntegrationItemsTable
      integrationId={integrationId}
      openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
      items={defaultListToDisplay}
      provider={IntegrationTypeEnum.Anrok}
      isLoading={isLoading}
    />
  )
}

export default AnrokIntegrationItemsListDefault
