import { gql } from '@apollo/client'
import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'

import { PaginatedContent } from '~/components/designSystem/Pagination/PaginatedContent'
import { usePageSearchParam } from '~/components/designSystem/Pagination/usePageSearchParam'
import { buildSearchAwareTablePlaceholder } from '~/components/designSystem/Table/buildSearchAwareTablePlaceholder'
import { Table, TableColumn, TablePlaceholder } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { Typography } from '~/components/designSystem/Typography'
import {
  ContractWalletTransactionAvailableFilters,
  Filters,
  formatFiltersForContractWalletTransactionsQuery,
} from '~/components/Filters'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import { SearchInput } from '~/components/SearchInput'
import { addToast } from '~/core/apolloClient'
import { CONTRACT_WALLET_TRANSACTION_LIST_FILTER_PREFIX } from '~/core/constants/filters'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import { useNavigate } from '~/core/router'
import { copyToClipboard } from '~/core/utils/copyToClipboard'
import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionForTransactionsSectionFragment,
  ContractWalletTransactionStatusEnum,
  useGetContractWalletTransactionsForTransactionsSectionLazyQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useDebouncedSearch } from '~/hooks/useDebouncedSearch'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { tw } from '~/styles/utils'

import { ContractWalletTransactionAvatar } from './ContractWalletTransactionAvatar'
import {
  getTransactionReasonTranslationKey,
  getTransactionStatusTranslationKey,
} from './translations'
import { useContractWalletTransactionDrawer } from './useContractWalletTransactionDrawer'
import {
  formatCreditAmount,
  formatSignedCreditAmount,
  getCreditAmountColor,
  TRANSACTION_ID_SEARCH_PARAM,
} from './utils'

gql`
  fragment ContractWalletTransactionForTransactionsSection on ContractWalletTransaction {
    id
    direction
    reason
    status
    priority
    creditAmountCents
    remainingCreditAmountCents
    currency
    createdAt
  }

  query getContractWalletTransactionsForTransactionsSection(
    $contractWalletId: ID!
    $page: Int
    $limit: Int
    $createdAtFrom: ISO8601DateTime
    $createdAtTo: ISO8601DateTime
    $creditAllocationCode: String
    $direction: ContractWalletTransactionDirectionEnum
    $reason: ContractWalletTransactionReasonEnum
    $searchTerm: String
    $status: ContractWalletTransactionStatusEnum
  ) {
    contractWalletTransactions(
      contractWalletId: $contractWalletId
      page: $page
      limit: $limit
      createdAtFrom: $createdAtFrom
      createdAtTo: $createdAtTo
      creditAllocationCode: $creditAllocationCode
      direction: $direction
      reason: $reason
      searchTerm: $searchTerm
      status: $status
    ) {
      collection {
        ...ContractWalletTransactionForTransactionsSection
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }
`

export const CONTRACT_WALLET_TRANSACTIONS_SECTION_TEST_ID = 'contract-wallet-transactions-section'
export const CONTRACT_WALLET_TRANSACTIONS_SEARCH_INPUT_TEST_ID =
  'contract-wallet-transactions-search-input'
export const CONTRACT_WALLET_TRANSACTIONS_TOP_UP_TEST_ID = 'contract-wallet-transactions-top-up'
export const CONTRACT_WALLET_TRANSACTIONS_VIEW_ACTION_TEST_ID =
  'contract-wallet-transactions-view-action'
export const CONTRACT_WALLET_TRANSACTIONS_COPY_ID_ACTION_TEST_ID =
  'contract-wallet-transactions-copy-id-action'

type ContractWalletTransactionsSectionProps = {
  walletId: string
  onTopUp: (() => void) | undefined
}

export const ContractWalletTransactionsSection = ({
  walletId,
  onTopUp,
}: ContractWalletTransactionsSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { intlFormatDateTimeOrgaTZ } = useOrganizationInfos()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { page, goToPage } = usePageSearchParam()
  const { openDrawer } = useContractWalletTransactionDrawer()
  const linkedTransactionId = searchParams.get(TRANSACTION_ID_SEARCH_PARAM)

  const filtersForQuery = useMemo(
    () => formatFiltersForContractWalletTransactionsQuery(searchParams),
    [searchParams],
  )
  const hasFilters = Object.keys(filtersForQuery).length > 0

  const [getTransactions, { data, loading, error, variables }] =
    useGetContractWalletTransactionsForTransactionsSectionLazyQuery({
      variables: { contractWalletId: walletId, page, limit: DEFAULT_PAGE_SIZE, ...filtersForQuery },
      context: { silentError: true },
      notifyOnNetworkStatusChange: true,
      fetchPolicy: 'network-only',
      nextFetchPolicy: 'network-only',
    })
  const { debouncedSearch, isLoading } = useDebouncedSearch(getTransactions, loading)
  const hasSearchTerm = !!variables?.searchTerm

  const searchAndResetPage = (value: string): void => {
    goToPage(1)
    debouncedSearch?.(value)
  }

  const removeLinkedTransactionParam = (): void => {
    const nextSearchParams = new URLSearchParams(window.location.search)

    if (!nextSearchParams.has(TRANSACTION_ID_SEARCH_PARAM)) return

    nextSearchParams.delete(TRANSACTION_ID_SEARCH_PARAM)
    navigate({ search: nextSearchParams.toString() }, { replace: true })
  }

  useEffect(() => {
    if (!linkedTransactionId) return

    openDrawer({ transactionId: linkedTransactionId, onClose: removeLinkedTransactionParam })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedTransactionId])

  const placeholder: TablePlaceholder = {
    ...buildSearchAwareTablePlaceholder({
      translate,
      hasSearchTerm,
      noResultTitleKey: 'text_1798463553729f8ccaqzabgs',
      emptyTitleKey: 'text_17984635537292lq9vbms88s',
      emptySubtitleKey: 'text_1798463553729mgr14lycqlm',
    }),
    ...(hasFilters &&
      !hasSearchTerm && {
        emptyState: {
          title: translate('text_1798463553729f8ccaqzabgs'),
          subtitle: translate('text_66ab48ea4ed9cd01084c60b8'),
        },
      }),
  }

  const columns: TableColumn<ContractWalletTransactionForTransactionsSectionFragment>[] = [
    {
      key: 'id',
      maxSpace: true,
      minWidth: 200,
      title: translate('text_62da6ec24a8e24e44f81288e'),
      content: ({ createdAt, direction, reason, status }) => {
        const isSettled = status === ContractWalletTransactionStatusEnum.Settled
        const date = intlFormatDateTimeOrgaTZ(createdAt).date

        return (
          <div className="flex min-w-0 items-center gap-3">
            <ContractWalletTransactionAvatar direction={direction} status={status} />
            <div className="flex min-w-0 flex-col">
              <Typography variant="bodyHl" color={isSettled ? 'grey700' : 'grey500'} noWrap>
                {translate(getTransactionReasonTranslationKey(reason))}
              </Typography>
              <Typography variant="caption" color="grey600" noWrap>
                {isSettled
                  ? date
                  : `${date} • ${translate(getTransactionStatusTranslationKey(status))}`}
              </Typography>
            </div>
          </div>
        )
      },
    },
    {
      key: 'priority',
      textAlign: 'right',
      minWidth: 96,
      title: translate('text_1755695821678c8hkgkxkh73'),
      content: ({ priority }) => (
        <Typography variant="body" color="grey600">
          {priority ?? '-'}
        </Typography>
      ),
    },
    {
      key: 'creditAmountCents',
      textAlign: 'right',
      minWidth: 160,
      title: translate('text_62da6ec24a8e24e44f812890'),
      content: (transaction) => (
        <div className="flex flex-col items-end">
          <Typography
            variant="bodyHl"
            color={getCreditAmountColor(transaction)}
            className={tw(
              transaction.status === ContractWalletTransactionStatusEnum.Failed && 'line-through',
            )}
            noWrap
          >
            {formatSignedCreditAmount(transaction)}
          </Typography>
          <Typography variant="caption" color="grey600" noWrap>
            {transaction.direction === ContractWalletTransactionDirectionEnum.Inbound
              ? translate('text_1798463553728wl873hwxit9', {
                  amount: formatCreditAmount(
                    transaction.remainingCreditAmountCents,
                    transaction.currency,
                  ),
                })
              : '-'}
          </Typography>
        </div>
      ),
    },
  ]

  const getRowActions = ({
    id,
  }: ContractWalletTransactionForTransactionsSectionFragment): Array<ActionItem<ContractWalletTransactionForTransactionsSectionFragment> | null> => [
    {
      title: translate('text_1798463553730nezymhrhun2'),
      startIcon: 'eye',
      dataTest: CONTRACT_WALLET_TRANSACTIONS_VIEW_ACTION_TEST_ID,
      onAction: () => openDrawer({ transactionId: id }),
    },
    {
      title: translate('text_1741258064758s59ws4fg2l9'),
      startIcon: 'duplicate',
      dataTest: CONTRACT_WALLET_TRANSACTIONS_COPY_ID_ACTION_TEST_ID,
      onAction: () => {
        copyToClipboard(id)
        addToast({ severity: 'info', translateKey: 'text_17412580835361rm20fysfba' })
      },
    },
  ]

  return (
    <section
      className="flex flex-col gap-6"
      data-test={CONTRACT_WALLET_TRANSACTIONS_SECTION_TEST_ID}
    >
      <SectionHeader
        title={translate('text_179846354177792d3fszun8h')}
        description={translate('text_1798463553728izu33tkdl8i')}
        contentClassName="gap-2"
        action={
          onTopUp && {
            label: translate('text_1741103892833yi7redcuhoc'),
            dataTest: CONTRACT_WALLET_TRANSACTIONS_TOP_UP_TEST_ID,
            onClick: onTopUp,
          }
        }
      />

      <Filters.Provider
        filtersNamePrefix={CONTRACT_WALLET_TRANSACTION_LIST_FILTER_PREFIX}
        availableFilters={ContractWalletTransactionAvailableFilters}
      >
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            onChange={searchAndResetPage}
            placeholder={translate('text_1798534400273hqw20bqcr6i')}
            data-test={CONTRACT_WALLET_TRANSACTIONS_SEARCH_INPUT_TEST_ID}
          />
          <Filters.Component className="contents" />
        </div>
      </Filters.Provider>

      <PaginatedContent
        metadata={data?.contractWalletTransactions?.metadata}
        loading={isLoading}
        onPageChange={goToPage}
      >
        <Table
          name="contract-wallet-transactions"
          data={data?.contractWalletTransactions?.collection ?? []}
          isLoading={isLoading}
          hasError={!!error}
          placeholder={placeholder}
          containerSize={0}
          containerClassName="h-auto shrink-0 -mb-px border-t border-grey-300"
          rowSize={72}
          onRowActionClick={({ id }) => openDrawer({ transactionId: id })}
          columns={columns}
          actionColumnTooltip={() => translate('text_634687079be251fdb438338f')}
          actionColumn={getRowActions}
        />
      </PaginatedContent>
    </section>
  )
}
