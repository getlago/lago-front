import { gql } from '@apollo/client'

import { IntegrationTypeEnum } from '~/generated/graphql'

import TaxIntegrationItemsListDefault, {
  type TaxIntegrationItemsListDefaultProps,
} from './TaxIntegrationItemsListDefault'

gql`
  fragment FonoaIntegrationItemsListDefault on CollectionMapping {
    id
    mappingType
    externalId
    externalAccountCode
    externalName
    billingEntityId
  }
`

const FonoaIntegrationItemsListDefault = (props: TaxIntegrationItemsListDefaultProps) => (
  <TaxIntegrationItemsListDefault {...props} provider={IntegrationTypeEnum.Fonoa} />
)

export default FonoaIntegrationItemsListDefault
