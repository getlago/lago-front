import { gql } from '@apollo/client'

import {
  MappableTypeEnum,
  MappingTypeEnum,
  useCreateFonoaIntegrationCollectionMappingMutation,
  useCreateFonoaIntegrationMappingMutation,
  useDeleteFonoaIntegrationCollectionMappingMutation,
  useDeleteFonoaIntegrationMappingMutation,
  useUpdateFonoaIntegrationCollectionMappingMutation,
  useUpdateFonoaIntegrationMappingMutation,
} from '~/generated/graphql'

import { FONOA_TAX_CODE_ERROR_DETAILS } from './getFonoaTaxCodeFieldErrors'

gql`
  fragment FonoaIntegrationMapItemDrawerCollectionMappingItem on CollectionMapping {
    id
    externalId
    externalName
    externalAccountCode
  }

  fragment FonoaIntegrationMapItemDrawerCollectionItem on Mapping {
    id
    externalId
    externalName
    externalAccountCode
  }

  # Mapping Creation
  mutation createFonoaIntegrationCollectionMapping(
    $input: CreateIntegrationCollectionMappingInput!
  ) {
    createIntegrationCollectionMapping(input: $input) {
      id
      ...FonoaIntegrationMapItemDrawerCollectionMappingItem
    }
  }

  mutation createFonoaIntegrationMapping($input: CreateIntegrationMappingInput!) {
    createIntegrationMapping(input: $input) {
      id
      ...FonoaIntegrationMapItemDrawerCollectionItem
    }
  }

  # Mapping edition
  mutation updateFonoaIntegrationCollectionMapping(
    $input: UpdateIntegrationCollectionMappingInput!
  ) {
    updateIntegrationCollectionMapping(input: $input) {
      id
    }
  }

  mutation updateFonoaIntegrationMapping($input: UpdateIntegrationMappingInput!) {
    updateIntegrationMapping(input: $input) {
      id
    }
  }

  # Mapping deletion
  mutation deleteFonoaIntegrationCollectionMapping(
    $input: DestroyIntegrationCollectionMappingInput!
  ) {
    destroyIntegrationCollectionMapping(input: $input) {
      id
    }
  }

  mutation deleteFonoaIntegrationMapping($input: DestroyIntegrationMappingInput!) {
    destroyIntegrationMapping(input: $input) {
      id
    }
  }
`

export const useFonoaIntegrationMappingCUD = (
  formType: MappableTypeEnum | MappingTypeEnum | undefined,
) => {
  const getRefetchQueries = () => {
    if (formType === MappableTypeEnum.AddOn) {
      return ['getAddOnsForFonoaItemsList']
    }

    if (formType === MappableTypeEnum.BillableMetric) {
      return ['getBillableMetricsForFonoaItemsList']
    }

    if (formType === MappableTypeEnum.Product) return ['getProductsForFonoaItemsList']

    return ['getFonoaIntegrationCollectionMappings']
  }

  const [createCollectionMapping] = useCreateFonoaIntegrationCollectionMappingMutation({
    context: { silentErrorDetails: FONOA_TAX_CODE_ERROR_DETAILS },
    refetchQueries: getRefetchQueries(),
  })
  const [createMapping] = useCreateFonoaIntegrationMappingMutation({
    context: { silentErrorDetails: FONOA_TAX_CODE_ERROR_DETAILS },
    refetchQueries: getRefetchQueries(),
  })

  const [updateCollectionMapping] = useUpdateFonoaIntegrationCollectionMappingMutation({
    context: { silentErrorDetails: FONOA_TAX_CODE_ERROR_DETAILS },
    refetchQueries: getRefetchQueries(),
  })
  const [updateMapping] = useUpdateFonoaIntegrationMappingMutation({
    context: { silentErrorDetails: FONOA_TAX_CODE_ERROR_DETAILS },
    refetchQueries: getRefetchQueries(),
  })

  const [deleteCollectionMapping] = useDeleteFonoaIntegrationCollectionMappingMutation({
    refetchQueries: getRefetchQueries(),
  })
  const [deleteMapping] = useDeleteFonoaIntegrationMappingMutation({
    refetchQueries: getRefetchQueries(),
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
