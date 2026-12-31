import { gql } from '@apollo/client'

import {
  StripeIntegrationItemsListDefaultFragmentDoc,
  useGetStripeIntegrationCollectionMappingsQuery,
} from '~/generated/graphql'

import StripeIntegrationItemsListDefault from './StripeIntegrationItemsListDefault'

gql`
  query getStripeIntegrationCollectionMappings($integrationId: ID!) {
    integrationCollectionMappings(integrationId: $integrationId) {
      collection {
        id
        ...StripeIntegrationItemsListDefault
      }
    }
  }

  ${StripeIntegrationItemsListDefaultFragmentDoc}
`

type StripeIntegrationItemsListProps = {
  integrationId: string
}

const StripeIntegrationItemsList = ({ integrationId }: StripeIntegrationItemsListProps) => {
  const { data, loading, error } = useGetStripeIntegrationCollectionMappingsQuery({
    variables: { integrationId },
  })

  return (
    <StripeIntegrationItemsListDefault
      defaultItems={data?.integrationCollectionMappings?.collection}
      integrationId={integrationId}
      isLoading={loading && !data}
      hasError={!!error}
    />
  )
}

export default StripeIntegrationItemsList
