import { gql } from '@apollo/client'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { getAllocationTypeTranslationKey } from '~/components/catalogWallets/transactions/translations'
import { Chip } from '~/components/designSystem/Chip'
import { PaginatedContent } from '~/components/designSystem/Pagination/PaginatedContent'
import { usePageSearchParam } from '~/components/designSystem/Pagination/usePageSearchParam'
import { buildSearchAwareTablePlaceholder } from '~/components/designSystem/Table/buildSearchAwareTablePlaceholder'
import { Table, TableColumn } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { Typography } from '~/components/designSystem/Typography'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  CreditAllocationForDrawerFragmentDoc,
  CreditAllocationForSectionFragment,
  useGetContractWalletCreditAllocationsForSectionQuery,
  useGetPlanWalletCreditAllocationsForSectionQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { useCreditAllocationDrawer } from './drawer/useCreditAllocationDrawer'
import { CreditAllocationWallet } from './types'
import { useDeleteCreditAllocationDialog } from './useDeleteCreditAllocationDialog'

gql`
  fragment CreditAllocationForSection on WalletCreditAllocation {
    id
    code
    trigger
    priority
    ...CreditAllocationForDrawer
  }

  query getPlanWalletCreditAllocationsForSection($planWalletId: ID!, $page: Int, $limit: Int) {
    planWalletCreditAllocations(planWalletId: $planWalletId, page: $page, limit: $limit) {
      collection {
        ...CreditAllocationForSection
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }

  query getContractWalletCreditAllocationsForSection(
    $contractWalletId: ID!
    $page: Int
    $limit: Int
  ) {
    contractWalletCreditAllocations(
      contractWalletId: $contractWalletId
      page: $page
      limit: $limit
    ) {
      collection {
        ...CreditAllocationForSection
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }

  ${CreditAllocationForDrawerFragmentDoc}
`

export const CREDIT_ALLOCATIONS_CREATE_TEST_ID = 'credit-allocations-create'
export const CREDIT_ALLOCATIONS_EDIT_ACTION_TEST_ID = 'credit-allocations-edit-action'
export const CREDIT_ALLOCATIONS_DELETE_ACTION_TEST_ID = 'credit-allocations-delete-action'

type CreditAllocationsSectionProps = {
  wallet: CreditAllocationWallet
  canEdit: boolean
}

export const CreditAllocationsSection = ({
  wallet,
  canEdit,
}: CreditAllocationsSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { page, goToPage } = usePageSearchParam()
  const { openDrawer } = useCreditAllocationDrawer()
  const { openDeleteCreditAllocationDialog } = useDeleteCreditAllocationDialog()
  const { owner, parentId, walletId } = wallet
  const isContract = owner === 'contract'

  const planResult = useGetPlanWalletCreditAllocationsForSectionQuery({
    variables: { planWalletId: walletId, page, limit: DEFAULT_PAGE_SIZE },
    skip: isContract,
    notifyOnNetworkStatusChange: true,
    fetchPolicy: 'network-only',
    nextFetchPolicy: 'network-only',
  })
  const contractResult = useGetContractWalletCreditAllocationsForSectionQuery({
    variables: { contractWalletId: walletId, page, limit: DEFAULT_PAGE_SIZE },
    skip: !isContract,
    notifyOnNetworkStatusChange: true,
    fetchPolicy: 'network-only',
    nextFetchPolicy: 'network-only',
  })
  const { loading, error } = isContract ? contractResult : planResult
  const allocations = isContract
    ? contractResult.data?.contractWalletCreditAllocations
    : planResult.data?.planWalletCreditAllocations

  const columns: TableColumn<CreditAllocationForSectionFragment>[] = [
    {
      key: 'code',
      maxSpace: true,
      minWidth: 200,
      title: translate('text_1798547015981m7amh9iouvf'),
      content: ({ code }) => (
        <Typography variant="bodyHl" color="grey700" noWrap>
          {code}
        </Typography>
      ),
    },
    {
      key: 'trigger',
      minWidth: 140,
      title: translate('text_6657c29c84ad4500ad764ee1'),
      content: ({ trigger }) => (
        <Chip label={translate(getAllocationTypeTranslationKey(trigger))} color="grey700" />
      ),
    },
    {
      key: 'priority',
      textAlign: 'right',
      title: translate('text_1755695821678c8hkgkxkh73'),
      content: ({ priority }) => (
        <Typography variant="body" color="grey600">
          {priority}
        </Typography>
      ),
    },
  ]

  const getRowActions = (
    allocation: CreditAllocationForSectionFragment,
  ): ActionItem<CreditAllocationForSectionFragment>[] => [
    {
      title: translate('text_1798547015980ofxbh8jxwdm'),
      startIcon: 'pen',
      dataTest: CREDIT_ALLOCATIONS_EDIT_ACTION_TEST_ID,
      onAction: () => openDrawer({ wallet, allocation }),
    },
    {
      title: translate('text_1798547015981wp1t7e0z28j'),
      startIcon: 'trash',
      dataTest: CREDIT_ALLOCATIONS_DELETE_ACTION_TEST_ID,
      onAction: () => openDeleteCreditAllocationDialog({ owner, id: allocation.id }),
    },
  ]

  return (
    <section className="flex flex-col gap-6">
      <SectionHeader
        title={translate('text_1798463553729tjnerq3xr5i')}
        description={translate('text_1798547015980epypk1l3ylh')}
        contentClassName="gap-2"
        action={{
          label: translate('text_1798547015980xifgw176ln2'),
          dataTest: CREDIT_ALLOCATIONS_CREATE_TEST_ID,
          hidden: !canEdit,
          onClick: () => openDrawer({ wallet }),
        }}
      />

      <PaginatedContent metadata={allocations?.metadata} loading={loading} onPageChange={goToPage}>
        <Table
          name="credit-allocations"
          data={allocations?.collection ?? []}
          isLoading={loading}
          hasError={!!error}
          placeholder={buildSearchAwareTablePlaceholder({
            translate,
            hasSearchTerm: false,
            noResultTitleKey: 'text_1798547015981aarx0spvu6h',
            emptyTitleKey: 'text_1798547015981aarx0spvu6h',
            emptySubtitleKey: isContract
              ? 'text_1798547015981aotiqrol30e'
              : 'text_1798547015981cvlgm5twiql',
          })}
          containerSize={0}
          containerClassName="h-auto shrink-0 -mb-px border-t border-grey-300"
          rowSize={72}
          onRowActionLink={({ id }) =>
            WALLET_DETAILS_CONFIG[owner].buildCreditAllocationPath({
              parentId,
              walletId,
              creditAllocationId: id,
            })
          }
          columns={columns}
          actionColumnTooltip={() => translate('text_6256de3bba111e00b3bfa51b')}
          actionColumn={canEdit ? getRowActions : undefined}
        />
      </PaginatedContent>
    </section>
  )
}
