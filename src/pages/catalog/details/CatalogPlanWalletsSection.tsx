import { gql } from '@apollo/client'

import { useWalletDrawer } from '~/components/catalogWallets/drawer/useWalletDrawer'
import { useDeletePlanWalletDialog } from '~/components/catalogWallets/useDeletePlanWalletDialog'
import { PaginatedContent } from '~/components/designSystem/Pagination/PaginatedContent'
import { usePageSearchParam } from '~/components/designSystem/Pagination/usePageSearchParam'
import { buildSearchAwareTablePlaceholder } from '~/components/designSystem/Table/buildSearchAwareTablePlaceholder'
import { Table, TableColumn } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { Typography } from '~/components/designSystem/Typography'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  CurrencyEnum,
  PlanWalletForWalletDrawerFragmentDoc,
  PlanWalletForWalletsSectionFragment,
  useGetPlanWalletsForWalletsSectionQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'

gql`
  fragment PlanWalletForWalletsSection on PlanWallet {
    id
    name
    code
    priority
    ...PlanWalletForWalletDrawer
  }

  query getPlanWalletsForWalletsSection($planId: ID!, $page: Int, $limit: Int) {
    planWallets(planId: $planId, page: $page, limit: $limit) {
      collection {
        ...PlanWalletForWalletsSection
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }

  ${PlanWalletForWalletDrawerFragmentDoc}
`

export const CATALOG_PLAN_WALLETS_SECTION_TEST_ID = 'catalog-plan-wallets-section'
export const CATALOG_PLAN_WALLETS_ADD_WALLET_TEST_ID = 'catalog-plan-wallets-add-wallet'
export const CATALOG_PLAN_WALLETS_EDIT_ACTION_TEST_ID = 'catalog-plan-wallets-edit-action'
export const CATALOG_PLAN_WALLETS_DELETE_ACTION_TEST_ID = 'catalog-plan-wallets-delete-action'

type CatalogPlanWalletsSectionProps = {
  catalogPlanId: string
  currency: CurrencyEnum | undefined
  isCodeLocked: boolean
}

export const CatalogPlanWalletsSection = ({
  catalogPlanId,
  currency,
  isCodeLocked,
}: CatalogPlanWalletsSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { openDrawer } = useWalletDrawer()
  const { openDeletePlanWalletDialog } = useDeletePlanWalletDialog()
  const { page, goToPage } = usePageSearchParam()
  const canUpdateWallets = hasPermissions(['plansUpdate'])

  const { data, loading, error } = useGetPlanWalletsForWalletsSectionQuery({
    variables: { planId: catalogPlanId, page, limit: DEFAULT_PAGE_SIZE },
    skip: !catalogPlanId,
    notifyOnNetworkStatusChange: true,
    fetchPolicy: 'network-only',
    nextFetchPolicy: 'network-only',
  })

  const placeholder = buildSearchAwareTablePlaceholder({
    translate,
    hasSearchTerm: false,
    noResultTitleKey: 'text_1797929926972vzwe6qylk6o',
    emptyTitleKey: 'text_1797929926972vzwe6qylk6o',
    emptySubtitleKey: 'text_1797930161311ytmym5j1iep',
  })

  const columns: TableColumn<PlanWalletForWalletsSectionFragment>[] = [
    {
      key: 'name',
      maxSpace: true,
      minWidth: 200,
      title: translate('text_1772536695408sddzumtfq2t'),
      content: ({ name, code }) => (
        <div className="flex flex-col">
          <Typography variant="bodyHl" color="grey700" noWrap>
            {name || code}
          </Typography>
          <Typography variant="caption" color="grey600" noWrap>
            {code}
          </Typography>
        </div>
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
    wallet: PlanWalletForWalletsSectionFragment,
  ): Array<ActionItem<PlanWalletForWalletsSectionFragment> | null> => {
    if (!canUpdateWallets) return []

    return [
      currency
        ? {
            title: translate('text_62e161ceb87c201025388aa2'),
            startIcon: 'pen',
            dataTest: CATALOG_PLAN_WALLETS_EDIT_ACTION_TEST_ID,
            onAction: () =>
              openDrawer({
                owner: 'plan',
                planId: catalogPlanId,
                currency,
                isCodeLocked,
                wallet,
              }),
          }
        : null,
      {
        title: translate('text_1797929926972cxvf9rsr1s7'),
        startIcon: 'trash',
        dataTest: CATALOG_PLAN_WALLETS_DELETE_ACTION_TEST_ID,
        onAction: () => openDeletePlanWalletDialog(wallet.id),
      },
    ]
  }

  return (
    <section className="flex flex-col gap-6" data-test={CATALOG_PLAN_WALLETS_SECTION_TEST_ID}>
      <SectionHeader
        title={translate('text_62d175066d2dbf1d50bc937c')}
        description={translate('text_1797929926972ffs36rlgmjf')}
        contentClassName="gap-2"
        action={{
          label: translate('text_1797929926972luvilp7pxfu'),
          startIcon: 'plus',
          dataTest: CATALOG_PLAN_WALLETS_ADD_WALLET_TEST_ID,
          hidden: !canUpdateWallets,
          disabled: !currency,
          onClick: () => {
            if (currency) {
              openDrawer({ owner: 'plan', planId: catalogPlanId, currency, isCodeLocked })
            }
          },
        }}
      />

      <PaginatedContent
        metadata={data?.planWallets?.metadata}
        loading={loading}
        onPageChange={goToPage}
      >
        <Table
          name="catalog-plan-wallets"
          data={data?.planWallets?.collection ?? []}
          isLoading={loading}
          hasError={!!error}
          placeholder={placeholder}
          containerSize={0}
          containerClassName="h-auto shrink-0 -mb-px border-t border-grey-300"
          rowSize={72}
          columns={columns}
          actionColumnTooltip={() => translate('text_6256de3bba111e00b3bfa51b')}
          actionColumn={getRowActions}
        />
      </PaginatedContent>
    </section>
  )
}
