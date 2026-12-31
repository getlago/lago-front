import { gql } from '@apollo/client'

import {
  useCreateStripeIntegrationCollectionMappingMutation,
  useCreateStripeIntegrationMappingMutation,
  useDeleteStripeIntegrationCollectionMappingMutation,
  useDeleteStripeIntegrationMappingMutation,
  useUpdateStripeIntegrationCollectionMappingMutation,
  useUpdateStripeIntegrationMappingMutation,
} from '~/generated/graphql'
import { CreateUpdateDeleteFunctions } from '~/pages/settings/integrations/common'

gql`
  # Mapping creation
  mutation createStripeIntegrationCollectionMapping(
    $input: CreateIntegrationCollectionMappingInput!
  ) {
    createIntegrationCollectionMapping(input: $input) {
      id
    }
  }

  mutation createStripeIntegrationMapping($input: CreateIntegrationMappingInput!) {
    createIntegrationMapping(input: $input) {
      id
    }
  }

  # Mapping edition
  mutation updateStripeIntegrationCollectionMapping(
    $input: UpdateIntegrationCollectionMappingInput!
  ) {
    updateIntegrationCollectionMapping(input: $input) {
      id
    }
  }

  mutation updateStripeIntegrationMapping($input: UpdateIntegrationMappingInput!) {
    updateIntegrationMapping(input: $input) {
      id
    }
  }

  # Mapping deletion
  mutation deleteStripeIntegrationCollectionMapping(
    $input: DestroyIntegrationCollectionMappingInput!
  ) {
    destroyIntegrationCollectionMapping(input: $input) {
      id
    }
  }

  mutation deleteStripeIntegrationMapping($input: DestroyIntegrationMappingInput!) {
    destroyIntegrationMapping(input: $input) {
      id
    }
  }
`

// The default list shows what the API holds, so each change of the prepaid credits mapping reads it again.
const COLLECTION_MAPPING_OPTIONS = { refetchQueries: ['getStripeIntegrationCollectionMappings'] }

export const useStripeIntegrationMappingCRUD = (): CreateUpdateDeleteFunctions => {
  const [createCollectionMapping] = useCreateStripeIntegrationCollectionMappingMutation(
    COLLECTION_MAPPING_OPTIONS,
  )
  const [updateCollectionMapping] = useUpdateStripeIntegrationCollectionMappingMutation(
    COLLECTION_MAPPING_OPTIONS,
  )
  const [deleteCollectionMapping] = useDeleteStripeIntegrationCollectionMappingMutation(
    COLLECTION_MAPPING_OPTIONS,
  )

  // The shared save code takes the six functions. No row opens the drawer on a product yet.
  const [createMapping] = useCreateStripeIntegrationMappingMutation()
  const [updateMapping] = useUpdateStripeIntegrationMappingMutation()
  const [deleteMapping] = useDeleteStripeIntegrationMappingMutation()

  return {
    createCollectionMapping,
    createMapping,
    deleteCollectionMapping,
    deleteMapping,
    updateCollectionMapping,
    updateMapping,
  }
}
