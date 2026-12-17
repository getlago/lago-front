import { GraphQLFormattedError } from 'graphql'
import { useLayoutEffect, useRef, useState } from 'react'

import { PaginatedContent } from '~/components/designSystem/Pagination/PaginatedContent'
import { usePageSearchParam } from '~/components/designSystem/Pagination/usePageSearchParam'
import { Table, TableColumn } from '~/components/designSystem/Table/Table'
import { Typography } from '~/components/designSystem/Typography'
import { PageSectionTitle } from '~/components/layouts/Section'
import {
  ItemMetadataDrawerCopy,
  ItemMetadataFormValues,
  useItemMetadataDrawer,
} from '~/components/metadata/useItemMetadataDrawer'
import { addToast, ERROR_LINK_SILENCED_CODES, isSilencedGQLError } from '~/core/apolloClient'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import { LagoApiError } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const METADATA_SAVE_SILENT_ERROR_CODES = [LagoApiError.UnprocessableEntity]

const SOMETHING_WENT_WRONG_KEY = 'text_1789030049529qvqnymyyk6j'
const READ_FAILED_KEY = 'text_62b31e1f6a5b8b1b745ece48'

// Auth errors are left out: the error link logs the user out on them.
const isSilencedByErrorLink = (errors: readonly GraphQLFormattedError[]): boolean =>
  errors.every(({ extensions }) =>
    isSilencedGQLError({
      extensions,
      silentErrorCodes: [...METADATA_SAVE_SILENT_ERROR_CODES, ...ERROR_LINK_SILENCED_CODES],
      silentErrorDetails: [],
    }),
  )

export type MetadataPair = { key: string; value?: string | null }

export type MetadataSaveResult =
  { isSaved: true } | { isSaved: false; errors?: readonly GraphQLFormattedError[] }

export type MetadataSectionProps = {
  name: string
  itemId: string
  metadata: MetadataPair[] | undefined
  hasError?: boolean
  canEdit: boolean
  readFresh: () => Promise<MetadataPair[]>
  save: (values: ItemMetadataFormValues) => Promise<MetadataSaveResult>
  copy: {
    title: string
    subtitle: string
    emptyStateTitle: string
    emptyStateSubtitle: string
    successToast: string
    drawerDescription: string
    drawer: ItemMetadataDrawerCopy
  }
}

type MetadataRow = { id: string } & MetadataPair

export const MetadataSection = ({
  name,
  itemId,
  metadata,
  hasError = false,
  canEdit,
  readFresh,
  save,
  copy,
}: MetadataSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { page, goToPage } = usePageSearchParam()
  const [isReading, setIsReading] = useState(false)

  const isOpeningRef = useRef(false)
  const shownItemIdRef = useRef<string | null>(itemId)

  useLayoutEffect(() => {
    shownItemIdRef.current = itemId

    return () => {
      shownItemIdRef.current = null
    }
  }, [itemId])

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
      const result = await save(values)

      if (!result.isSaved) {
        if (!result.errors?.length || isSilencedByErrorLink(result.errors)) showErrorToast()

        return false
      }
    } catch {
      showErrorToast()

      return false
    }

    addToast({ severity: 'success', message: copy.successToast })

    return true
  }

  const { openDrawer } = useItemMetadataDrawer({
    description: copy.drawerDescription,
    copy: copy.drawer,
    onSave: handleSave,
  })

  // The save replaces every pair, so seed from a fresh read: a change made elsewhere
  // since the page loaded must not be wiped, and an unreadable item must not open empty.
  const openFreshDrawer = async (): Promise<void> => {
    if (isOpeningRef.current) return

    isOpeningRef.current = true
    setIsReading(true)

    try {
      let freshPairs: MetadataPair[]

      try {
        freshPairs = await readFresh()
      } catch {
        if (shownItemIdRef.current === itemId) {
          addToast({ severity: 'danger', translateKey: READ_FAILED_KEY })
        }

        return
      }

      if (shownItemIdRef.current !== itemId) return

      openDrawer({
        metadata: freshPairs.map(({ key, value }) => ({ key, value: value || '' })),
      })
    } finally {
      isOpeningRef.current = false
      setIsReading(false)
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
    isReady && canEdit
      ? {
          title: translate(
            hasMetadata ? 'text_6405cac5c833dcf18cacff2a' : 'text_6405cac5c833dcf18cad0196',
          ),
          dataTest: `${name}-action`,
          isDisabled: isReading,
          onClick: openFreshDrawer,
        }
      : undefined

  return (
    <section className="flex flex-col gap-6">
      <PageSectionTitle
        className="mb-0"
        title={copy.title}
        subtitle={copy.subtitle}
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
          name={name}
          data={rows}
          columns={columns}
          isLoading={isLoading}
          hasError={hasError}
          containerSize={0}
          containerClassName="border-t border-grey-300"
          placeholder={{
            emptyState: {
              title: copy.emptyStateTitle,
              subtitle: copy.emptyStateSubtitle,
            },
          }}
          hideLastRowBorder
        />
      </PaginatedContent>
    </section>
  )
}
