import { gql } from '@apollo/client'
import { useMemo, useRef } from 'react'

import { PaginatedContent } from '~/components/designSystem/Pagination/PaginatedContent'
import { usePageSearchParam } from '~/components/designSystem/Pagination/usePageSearchParam'
import { Table, TableColumn } from '~/components/designSystem/Table/Table'
import { Typography } from '~/components/designSystem/Typography'
import { PageSectionTitle } from '~/components/layouts/Section'
import {
  ItemMetadataDrawer,
  ItemMetadataDrawerLabelKeys,
  ItemMetadataDrawerRef,
  ItemMetadataFormValues,
} from '~/components/metadata/ItemMetadataDrawer'
import { addToast } from '~/core/apolloClient'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import { LagoApiError, useUpdateCatalogPlanMetadataMutation } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'

export const CATALOG_PLAN_METADATA_ACTION_TEST_ID = 'catalog-plan-metadata-action'

const METADATA_DRAWER_LABEL_KEYS: ItemMetadataDrawerLabelKeys = {
  addTitle: 'text_1796047505677q87kcgb807w',
  editTitle: 'text_6405cac5c833dcf18cacff2a',
  addSubmit: 'text_1796047505677q87kcgb807w',
  keyPlaceholder: 'text_65e9c6d183491188fbbcf076',
  valuePlaceholder: 'text_1741014096283pwl7a5oa69a',
  removeTooltip: 'text_17960475056772usk6ygbzsn',
}

gql`
  fragment CatalogPlanMetadataForSection on CatalogPlan {
    id
    metadata {
      key
      value
    }
  }

  mutation updateCatalogPlanMetadata($input: UpdateCatalogPlanInput!) {
    updateCatalogPlan(input: $input) {
      id
      ...CatalogPlanMetadataForSection
    }
  }
`

type CatalogPlanMetadataPair = { key: string; value?: string | null }

type CatalogPlanMetadataSectionProps = {
  catalogPlanId: string
  metadata: CatalogPlanMetadataPair[]
}

type MetadataRow = { id: string; key: string; value?: string | null }

export const CatalogPlanMetadataSection = ({
  catalogPlanId,
  metadata,
}: CatalogPlanMetadataSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { page, goToPage } = usePageSearchParam()
  const drawerRef = useRef<ItemMetadataDrawerRef>(null)

  const [updateCatalogPlanMetadata] = useUpdateCatalogPlanMetadataMutation({
    context: { silentErrorCodes: [LagoApiError.UnprocessableEntity] },
  })

  const hasMetadata = metadata.length > 0
  const totalPages = Math.max(1, Math.ceil(metadata.length / DEFAULT_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  const rows = useMemo<MetadataRow[]>(
    () =>
      metadata
        .slice((currentPage - 1) * DEFAULT_PAGE_SIZE, currentPage * DEFAULT_PAGE_SIZE)
        .map(({ key, value }) => ({ id: key, key, value })),
    [metadata, currentPage],
  )

  const openDrawer = (): void => {
    drawerRef.current?.openDrawer({
      metadata: metadata.map(({ key, value }) => ({ key, value: value || '' })),
    })
  }

  const handleSave = async (values: ItemMetadataFormValues): Promise<boolean> => {
    const { data, errors } = await updateCatalogPlanMetadata({
      variables: { input: { id: catalogPlanId, metadata: values.metadata } },
    })

    if (errors || !data?.updateCatalogPlan) {
      addToast({ severity: 'danger', message: translate('text_1789030049529qvqnymyyk6j') })

      return false
    }

    addToast({ severity: 'success', message: translate('text_1789030049529tdyr0nk1liw') })

    return true
  }

  const columns: Array<TableColumn<MetadataRow>> = [
    {
      key: 'key',
      title: translate('text_63fcc3218d35b9377840f5a3'),
      minWidth: 240,
      content: (row) => (
        <Typography variant="body" color="grey600" className="break-words">
          {row.key}
        </Typography>
      ),
    },
    {
      key: 'value',
      title: translate('text_63fcc3218d35b9377840f5ab'),
      maxSpace: true,
      content: (row) => (
        <Typography variant="body" color="grey700" className="break-words">
          {row.value || '-'}
        </Typography>
      ),
    },
  ]

  const action = hasPermissions(['plansUpdate'])
    ? {
        title: translate(
          hasMetadata ? 'text_6405cac5c833dcf18cacff2a' : 'text_6405cac5c833dcf18cad0196',
        ),
        dataTest: CATALOG_PLAN_METADATA_ACTION_TEST_ID,
        onClick: openDrawer,
      }
    : undefined

  return (
    <section className="flex flex-col gap-6">
      <PageSectionTitle
        className="mb-0"
        title={translate('text_63fcc3218d35b9377840f59b')}
        subtitle={translate('text_1796047505677gnljfp6qkcq')}
        action={action}
      />

      <div>
        <PaginatedContent
          sticky={false}
          metadata={{ currentPage, totalPages, totalCount: metadata.length }}
          pageSize={DEFAULT_PAGE_SIZE}
          onPageChange={goToPage}
        >
          <Table
            name="catalog-plan-metadata"
            data={rows}
            columns={columns}
            containerSize={0}
            containerClassName="border-t border-grey-300"
            placeholder={{
              emptyState: {
                title: translate('text_1796047505677b879ezzha6x'),
                subtitle: translate('text_17960475056777fkv8gir7z8'),
              },
            }}
            hideLastRowBorder
          />
        </PaginatedContent>
      </div>

      <ItemMetadataDrawer
        ref={drawerRef}
        description={translate('text_1796047505677zxju1z4h0s7')}
        labelKeys={METADATA_DRAWER_LABEL_KEYS}
        onSave={handleSave}
      />
    </section>
  )
}
