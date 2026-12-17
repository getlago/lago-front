import { gql } from '@apollo/client'

import {
  METADATA_SAVE_SILENT_ERROR_CODES,
  MetadataPair,
  MetadataSaveResult,
  MetadataSection,
} from '~/components/metadata/MetadataSection'
import { ItemMetadataFormValues } from '~/components/metadata/useItemMetadataDrawer'
import {
  CatalogPlanMetadataForSectionFragment,
  useGetCatalogPlanMetadataForEditionLazyQuery,
  useUpdateCatalogPlanMetadataMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'

const CATALOG_PLAN_METADATA_NAME = 'catalog-plan-metadata'

export const CATALOG_PLAN_METADATA_ACTION_TEST_ID = 'catalog-plan-metadata-action'

gql`
  fragment CatalogPlanMetadataForSection on CatalogPlan {
    id
    metadata {
      key
      value
    }
  }

  query getCatalogPlanMetadataForEdition($id: ID!) {
    catalogPlan(id: $id) {
      id
      ...CatalogPlanMetadataForSection
    }
  }

  mutation updateCatalogPlanMetadata($input: UpdateCatalogPlanInput!) {
    updateCatalogPlan(input: $input) {
      id
      ...CatalogPlanMetadataForSection
    }
  }
`

type CatalogPlanMetadataSectionProps = {
  catalogPlanId: string
  metadata: NonNullable<CatalogPlanMetadataForSectionFragment['metadata']> | undefined
  hasError?: boolean
}

export const CatalogPlanMetadataSection = ({
  catalogPlanId,
  metadata,
  hasError = false,
}: CatalogPlanMetadataSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const [readMetadata] = useGetCatalogPlanMetadataForEditionLazyQuery({
    fetchPolicy: 'network-only',
    context: { silentError: true },
  })
  const [updateCatalogPlanMetadata] = useUpdateCatalogPlanMetadataMutation({
    errorPolicy: 'all',
    context: { silentErrorCodes: METADATA_SAVE_SILENT_ERROR_CODES },
  })

  const readFresh = async (): Promise<MetadataPair[]> => {
    const result = await readMetadata({ variables: { id: catalogPlanId } })
    const plan = result.data?.catalogPlan

    // On error Apollo still spreads the previous result into `data`, so check both.
    if (result.error || !plan) throw result.error ?? new Error('Catalog plan not found')

    return plan.metadata ?? []
  }

  const save = async (values: ItemMetadataFormValues): Promise<MetadataSaveResult> => {
    const { data, errors } = await updateCatalogPlanMetadata({
      variables: { input: { id: catalogPlanId, metadata: values.metadata } },
    })

    if (errors?.length || !data?.updateCatalogPlan) return { isSaved: false, errors }

    return { isSaved: true }
  }

  return (
    <MetadataSection
      name={CATALOG_PLAN_METADATA_NAME}
      actionTestId={CATALOG_PLAN_METADATA_ACTION_TEST_ID}
      itemId={catalogPlanId}
      metadata={metadata}
      hasError={hasError}
      canEdit={hasPermissions(['plansUpdate'])}
      readFresh={readFresh}
      save={save}
      subtitle={translate('text_1796047505677gnljfp6qkcq')}
      emptyStateSubtitle={translate('text_17960475056777fkv8gir7z8')}
      successToast={translate('text_17961476525889so7w6s0z75')}
      drawerDescription={translate('text_1796047505677zxju1z4h0s7')}
    />
  )
}
