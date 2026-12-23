import { gql } from '@apollo/client'

import { CREATE_TAX_ROUTE } from '~/core/router'
import {
  GetTaxesForXeroItemsListQuery,
  InputMaybe,
  IntegrationTypeEnum,
  MappableTypeEnum,
  useGetTaxesForXeroItemsListLazyQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { OpenMappableIntegrationMapItemDrawer } from '~/pages/settings/integrations/common'
import FetchableIntegrationItemList from '~/pages/settings/integrations/FetchableIntegrationItemList'

gql`
  fragment XeroIntegrationItemsListTaxes on Tax {
    id
    name
    code
    integrationMappings(integrationId: $integrationId) {
      id
      externalId
      externalAccountCode
      externalName
      mappableType
      billingEntityId
      mappableId
    }
  }
`

type XeroIntegrationItemsListTaxesProps = {
  data: GetTaxesForXeroItemsListQuery | undefined
  fetchMoreTaxes: ReturnType<typeof useGetTaxesForXeroItemsListLazyQuery>[1]['fetchMore']
  hasError: boolean
  integrationId: string
  searchTerm: InputMaybe<string> | undefined
  isLoading: boolean
  openIntegrationMapItemDrawer: OpenMappableIntegrationMapItemDrawer
}

const XeroIntegrationItemsListTaxes = ({
  data,
  fetchMoreTaxes,
  hasError,
  integrationId,
  isLoading,
  openIntegrationMapItemDrawer,
  searchTerm,
}: XeroIntegrationItemsListTaxesProps) => {
  const { translate } = useInternationalization()

  return (
    <FetchableIntegrationItemList
      integrationId={integrationId}
      data={data?.taxes}
      fetchMore={fetchMoreTaxes}
      hasError={hasError}
      searchTerm={searchTerm}
      isLoading={isLoading}
      openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
      createRoute={CREATE_TAX_ROUTE}
      mappableType={MappableTypeEnum.Tax}
      provider={IntegrationTypeEnum.Xero}
      firstColumnName={translate('text_645bb193927b375079d28a8f')}
    />
  )
}

export default XeroIntegrationItemsListTaxes
