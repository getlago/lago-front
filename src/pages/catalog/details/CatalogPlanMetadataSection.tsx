import { gql } from '@apollo/client'
import { GraphQLFormattedError } from 'graphql'
import { useLayoutEffect, useRef } from 'react'

import { PaginatedContent } from '~/components/designSystem/Pagination/PaginatedContent'
import { usePageSearchParam } from '~/components/designSystem/Pagination/usePageSearchParam'
import { Table, TableColumn } from '~/components/designSystem/Table/Table'
import { Typography } from '~/components/designSystem/Typography'
import { PageSectionTitle } from '~/components/layouts/Section'
import {
  ItemMetadataFormValues,
  useItemMetadataDrawer,
} from '~/components/metadata/useItemMetadataDrawer'
import { addToast, ERROR_LINK_SILENCED_CODES, isSilencedGQLError } from '~/core/apolloClient'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  CatalogPlanMetadataForSectionFragment,
  LagoApiError,
  useGetCatalogPlanMetadataForEditionLazyQuery,
  useUpdateCatalogPlanMetadataMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'

export const CATALOG_PLAN_METADATA_ACTION_TEST_ID = 'catalog-plan-metadata-action'

const SOMETHING_WENT_WRONG_KEY = 'text_1789030049529qvqnymyyk6j'
const READ_FAILED_KEY = 'text_62b31e1f6a5b8b1b745ece48'

const SAVE_SILENT_ERROR_CODES = [LagoApiError.UnprocessableEntity]

// Auth errors are left out: the error link logs the user out on them.
const isSilencedByErrorLink = (errors: readonly GraphQLFormattedError[]): boolean =>
  errors.every(({ extensions }) =>
    isSilencedGQLError({
      extensions,
      silentErrorCodes: [...SAVE_SILENT_ERROR_CODES, ...ERROR_LINK_SILENCED_CODES],
      silentErrorDetails: [],
    }),
  )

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

type MetadataRow = { id: string; key: string; value?: string | null }

export const CatalogPlanMetadataSection = ({
  catalogPlanId,
  metadata,
  hasError = false,
}: CatalogPlanMetadataSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { page, goToPage } = usePageSearchParam()
  const [readMetadata, { loading: isReading }] = useGetCatalogPlanMetadataForEditionLazyQuery({
    fetchPolicy: 'network-only',
    context: { silentError: true },
  })
  const [updateCatalogPlanMetadata] = useUpdateCatalogPlanMetadataMutation({
    errorPolicy: 'all',
    context: { silentErrorCodes: SAVE_SILENT_ERROR_CODES },
  })

  const isOpeningRef = useRef(false)
  const shownPlanIdRef = useRef<string | null>(catalogPlanId)

  useLayoutEffect(() => {
    shownPlanIdRef.current = catalogPlanId

    return () => {
      shownPlanIdRef.current = null
    }
  }, [catalogPlanId])

  const isLoading = metadata === undefined && !hasError
  const isReady = metadata !== undefined && !hasError
  const pairs = metadata ?? []
  const hasMetadata = pairs.length > 0
  const totalPages = Math.max(1, Math.ceil(pairs.length / DEFAULT_PAGE_SIZE))
  const visiblePage = Math.min(page, totalPages)

  const rows: MetadataRow[] = pairs
    .slice((visiblePage - 1) * DEFAULT_PAGE_SIZE, visiblePage * DEFAULT_PAGE_SIZE)
    .map(({ key, value }) => ({ id: key, key, value }))

  const handleSave = async (values: ItemMetadataFormValues): Promise<boolean> => {
    const showErrorToast = (): void =>
      addToast({ severity: 'danger', message: translate(SOMETHING_WENT_WRONG_KEY) })

    try {
      const { data, errors } = await updateCatalogPlanMetadata({
        variables: { input: { id: catalogPlanId, metadata: values.metadata } },
      })

      if (errors?.length || !data?.updateCatalogPlan) {
        if (!errors?.length || isSilencedByErrorLink(errors)) showErrorToast()

        return false
      }
    } catch {
      showErrorToast()

      return false
    }

    addToast({ severity: 'success', message: translate('text_17961476525889so7w6s0z75') })

    return true
  }

  const { openDrawer } = useItemMetadataDrawer({
    description: translate('text_1796047505677zxju1z4h0s7'),
    copy: {
      addTitle: translate('text_1796047505677q87kcgb807w'),
      editTitle: translate('text_6405cac5c833dcf18cacff2a'),
      addSubmitLabel: translate('text_1796047505677q87kcgb807w'),
      tableLabel: translate('text_1796053277411hruiqhvcu1c'),
      keyPlaceholder: translate('text_65e9c6d183491188fbbcf076'),
      valuePlaceholder: translate('text_1741014096283pwl7a5oa69a'),
      removeRowTooltip: translate('text_17960475056772usk6ygbzsn'),
    },
    onSave: handleSave,
  })

  // The save replaces every pair, so seed from a fresh read: a change made elsewhere
  // since the page loaded must not be wiped, and an unreadable plan must not open empty.
  const openFreshDrawer = async (): Promise<void> => {
    if (isOpeningRef.current) return

    isOpeningRef.current = true

    try {
      const result = await readMetadata({ variables: { id: catalogPlanId } })

      if (shownPlanIdRef.current !== catalogPlanId) return

      const plan = result.data?.catalogPlan

      // On error Apollo still spreads the previous result into `data`, so check both.
      if (result.error || !plan) {
        addToast({ severity: 'danger', translateKey: READ_FAILED_KEY })

        return
      }

      openDrawer({
        metadata: (plan.metadata ?? []).map(({ key, value }) => ({ key, value: value || '' })),
      })
    } finally {
      isOpeningRef.current = false
    }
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

  const action =
    isReady && hasPermissions(['plansUpdate'])
      ? {
          title: translate(
            hasMetadata ? 'text_6405cac5c833dcf18cacff2a' : 'text_6405cac5c833dcf18cad0196',
          ),
          dataTest: CATALOG_PLAN_METADATA_ACTION_TEST_ID,
          isDisabled: isReading,
          onClick: openFreshDrawer,
        }
      : undefined

  return (
    <section className="flex flex-col gap-6">
      <PageSectionTitle
        className="mb-0"
        title={translate('text_63fcc3218d35b9377840f59b')}
        subtitle={translate('text_1796047505677gnljfp6qkcq')}
        action={action}
        loading={isLoading}
      />

      <PaginatedContent
        sticky={false}
        metadata={{ currentPage: page, totalPages, totalCount: pairs.length }}
        loading={isLoading}
        onPageChange={goToPage}
      >
        <Table
          name="catalog-plan-metadata"
          data={rows}
          columns={columns}
          isLoading={isLoading}
          hasError={hasError}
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
    </section>
  )
}
