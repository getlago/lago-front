import { gql } from '@apollo/client'

import { IntegrationTypeEnum } from '~/generated/graphql'

import TaxIntegrationItemsListDefault, {
  type TaxIntegrationItemsListDefaultProps,
} from './TaxIntegrationItemsListDefault'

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

const AvalaraIntegrationItemsListDefault = (props: TaxIntegrationItemsListDefaultProps) => (
  <TaxIntegrationItemsListDefault {...props} provider={IntegrationTypeEnum.Avalara} />
)

export default AvalaraIntegrationItemsListDefault
