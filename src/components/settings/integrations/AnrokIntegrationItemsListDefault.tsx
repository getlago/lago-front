import { gql } from '@apollo/client'

import { IntegrationTypeEnum } from '~/generated/graphql'

import TaxIntegrationItemsListDefault, {
  type TaxIntegrationItemsListDefaultProps,
} from './TaxIntegrationItemsListDefault'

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

const AnrokIntegrationItemsListDefault = (props: TaxIntegrationItemsListDefaultProps) => (
  <TaxIntegrationItemsListDefault {...props} provider={IntegrationTypeEnum.Anrok} />
)

export default AnrokIntegrationItemsListDefault
