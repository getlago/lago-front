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
      externalId
      externalName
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

// The fields the products list reads on a mapping.
const MAPPING_CACHE_FRAGMENT = gql`
  fragment StripeMappingCacheFields on Mapping {
    id
    externalId
    externalName
    externalAccountCode
    mappableType
    billingEntityId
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

  // The products list is paginated: reading it again would send a scrolled list back to its first
  // page, so each change of a product's mapping is written to the cache instead.
  const [createMapping] = useCreateStripeIntegrationMappingMutation({
    update(cache, { data }, { variables }) {
      if (!data?.createIntegrationMapping || !variables?.input) return

      const newMapping = data.createIntegrationMapping
      const { mappableId, mappableType, billingEntityId } = variables.input

      cache.modify({
        id: cache.identify({ __typename: 'Product', id: mappableId }),
        fields: {
          integrationMappings(existingMappings = []) {
            const newRef = cache.writeFragment({
              data: {
                __typename: 'Mapping',
                id: newMapping.id,
                externalId: newMapping.externalId,
                externalName: newMapping.externalName ?? null,
                externalAccountCode: null,
                mappableType,
                billingEntityId: billingEntityId ?? null,
              },
              fragment: MAPPING_CACHE_FRAGMENT,
            })

            return [...existingMappings, newRef]
          },
        },
      })
    },
  })
  const [updateMapping] = useUpdateStripeIntegrationMappingMutation({
    update(cache, _result, { variables }) {
      if (!variables?.input) return

      const { id, externalId, externalName } = variables.input

      cache.modify({
        id: cache.identify({ __typename: 'Mapping', id }),
        fields: {
          ...(externalId !== undefined && { externalId: () => externalId }),
          ...(externalName !== undefined && { externalName: () => externalName }),
        },
      })
    },
  })
  const [deleteMapping] = useDeleteStripeIntegrationMappingMutation({
    update(cache, { data }) {
      if (!data?.destroyIntegrationMapping?.id) return

      // A list drops by itself a mapping that is no longer in the cache.
      cache.evict({
        id: cache.identify({ __typename: 'Mapping', id: data.destroyIntegrationMapping.id }),
      })
      cache.gc()
    },
  })

  return {
    createCollectionMapping,
    createMapping,
    deleteCollectionMapping,
    deleteMapping,
    updateCollectionMapping,
    updateMapping,
  }
}
