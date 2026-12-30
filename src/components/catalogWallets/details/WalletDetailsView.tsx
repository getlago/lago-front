import { gql } from '@apollo/client'
import { ReactNode } from 'react'
import { useParams } from 'react-router'

import { AppliedRateCardDetailsPlaceholder } from '~/components/appliedRateCards/details/AppliedRateCardDetailsPlaceholder'
import { CreditAllocationsSection } from '~/components/catalogWallets/creditAllocations/CreditAllocationsSection'
import { CreditAllocationWallet } from '~/components/catalogWallets/creditAllocations/types'
import { useWalletDrawer } from '~/components/catalogWallets/drawer/useWalletDrawer'
import { useTopUpContractWalletDrawer } from '~/components/catalogWallets/topUp/useTopUpContractWalletDrawer'
import { ContractWalletTransactionsSection } from '~/components/catalogWallets/transactions/ContractWalletTransactionsSection'
import { useDeletePlanWalletDialog } from '~/components/catalogWallets/useDeletePlanWalletDialog'
import { WalletAlertsSection } from '~/components/catalogWallets/walletAlerts/WalletAlertsSection'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderAction, MainHeaderDropdownItem } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import {
  WalletDetailsTabsOptionsEnum,
  WalletOverviewSectionsEnum,
} from '~/core/constants/tabsOptions'
import { useNavigate } from '~/core/router'
import {
  useGetContractWalletAlertsCountForNavQuery,
  useGetContractWalletCreditAllocationsCountForNavQuery,
  useGetPlanWalletAlertsCountForNavQuery,
  useGetPlanWalletCreditAllocationsCountForNavQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { usePermissions } from '~/hooks/usePermissions'

import { WalletDetailsData, WalletOwner } from './types'
import { WalletActivityLogs } from './WalletActivityLogs'
import { WALLET_DETAILS_CONFIG } from './walletDetailsConfig'
import { WalletMetadataSection } from './WalletMetadataSection'
import { WalletOverviewNav } from './WalletOverviewNav'
import { WalletOverviewSection } from './WalletOverviewSection'

gql`
  query getPlanWalletCreditAllocationsCountForNav($planWalletId: ID!) {
    planWalletCreditAllocations(planWalletId: $planWalletId, limit: 1) {
      metadata {
        totalCount
      }
    }
  }

  query getContractWalletCreditAllocationsCountForNav($contractWalletId: ID!) {
    contractWalletCreditAllocations(contractWalletId: $contractWalletId, limit: 1) {
      metadata {
        totalCount
      }
    }
  }

  query getPlanWalletAlertsCountForNav($planWalletId: ID!) {
    planWalletAlerts(planWalletId: $planWalletId, limit: 1) {
      metadata {
        totalCount
      }
    }
  }

  query getContractWalletAlertsCountForNav($contractWalletId: ID!) {
    contractWalletAlerts(contractWalletId: $contractWalletId, limit: 1) {
      metadata {
        totalCount
      }
    }
  }
`

export const WALLET_DETAILS_ACTIONS_TEST_ID = 'wallet-details-actions'
export const WALLET_DETAILS_EDIT_TEST_ID = 'wallet-details-edit'
export const WALLET_DETAILS_DELETE_TEST_ID = 'wallet-details-delete'
export const WALLET_DETAILS_TOP_UP_TEST_ID = 'wallet-details-top-up'
export const WALLET_DETAILS_OVERVIEW_TAB_TEST_ID = 'wallet-details-overview-tab'
export const WALLET_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID = 'wallet-details-activity-logs-tab'

type WalletDetailsViewProps = {
  owner: WalletOwner
  data: WalletDetailsData | undefined
  loading: boolean
  hasError: boolean
}

const RENDERED_SECTIONS: Record<WalletOwner, WalletOverviewSectionsEnum[]> = {
  plan: [
    WalletOverviewSectionsEnum.walletOverview,
    WalletOverviewSectionsEnum.metadata,
    WalletOverviewSectionsEnum.creditAllocation,
    WalletOverviewSectionsEnum.walletAlerts,
  ],
  contract: [
    WalletOverviewSectionsEnum.walletOverview,
    WalletOverviewSectionsEnum.walletTransactions,
    WalletOverviewSectionsEnum.metadata,
    WalletOverviewSectionsEnum.creditAllocation,
    WalletOverviewSectionsEnum.walletAlerts,
  ],
}

const getActiveSection = (
  owner: WalletOwner,
  value: string | undefined,
): WalletOverviewSectionsEnum =>
  RENDERED_SECTIONS[owner].find((section) => section === value) ??
  WalletOverviewSectionsEnum.walletOverview

const WalletDetailsContent = ({ data }: { data: WalletDetailsData }): JSX.Element => {
  const { section } = useParams()
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { isPremium } = useCurrentUser()
  const { hasPermissions } = usePermissions()
  const { openDrawer } = useWalletDrawer()
  const { openDrawer: openTopUpDrawer } = useTopUpContractWalletDrawer()
  const { openDeletePlanWalletDialog } = useDeletePlanWalletDialog()
  const activeTabContent = useMainHeaderTabContent()

  const { owner, parent, wallet } = data
  const config = WALLET_DETAILS_CONFIG[owner]
  const parentWalletsPath = config.buildParentWalletsPath(parent.id)
  const walletPathParams = { parentId: parent.id, walletId: wallet.id }
  const overviewPath = config.buildWalletPath({
    ...walletPathParams,
    tab: WalletDetailsTabsOptionsEnum.overview,
  })
  const activeSection = getActiveSection(owner, section)

  const canUpdate = hasPermissions([config.updatePermission])
  const isReadOnly = owner === 'contract' && parent.isLocked
  const canEditSections = canUpdate && !isReadOnly

  const { data: planCountData } = useGetPlanWalletCreditAllocationsCountForNavQuery({
    variables: { planWalletId: wallet.id },
    skip: owner !== 'plan',
    fetchPolicy: 'no-cache',
    nextFetchPolicy: 'no-cache',
  })
  const { data: contractCountData } = useGetContractWalletCreditAllocationsCountForNavQuery({
    variables: { contractWalletId: wallet.id },
    skip: owner !== 'contract',
    fetchPolicy: 'no-cache',
    nextFetchPolicy: 'no-cache',
  })
  const creditAllocationsCount = (
    planCountData?.planWalletCreditAllocations ?? contractCountData?.contractWalletCreditAllocations
  )?.metadata.totalCount

  const { data: planAlertsCountData } = useGetPlanWalletAlertsCountForNavQuery({
    variables: { planWalletId: wallet.id },
    skip: owner !== 'plan',
    fetchPolicy: 'no-cache',
    nextFetchPolicy: 'no-cache',
  })
  const { data: contractAlertsCountData } = useGetContractWalletAlertsCountForNavQuery({
    variables: { contractWalletId: wallet.id },
    skip: owner !== 'contract',
    fetchPolicy: 'no-cache',
    nextFetchPolicy: 'no-cache',
  })
  const walletAlertsCount = (
    planAlertsCountData?.planWalletAlerts ?? contractAlertsCountData?.contractWalletAlerts
  )?.metadata.totalCount

  const sectionWalletBase = {
    parentId: parent.id,
    walletId: wallet.id,
    currency: wallet.currency,
  }
  const creditAllocationWallet: CreditAllocationWallet =
    owner === 'plan'
      ? { ...sectionWalletBase, owner, isCodeLocked: parent.isLocked }
      : { ...sectionWalletBase, owner }

  const getSectionPath = (target: WalletOverviewSectionsEnum): string => {
    if (target === WalletOverviewSectionsEnum.walletOverview) return overviewPath

    return config.buildWalletSectionPath({ ...walletPathParams, section: target })
  }

  const getEditDrawerOpener = (): (() => void) | undefined => {
    if (!canUpdate || isReadOnly) return undefined

    if (data.owner === 'contract') {
      return () =>
        openDrawer({
          owner: 'contract',
          contractId: parent.id,
          currency: data.wallet.currency,
          wallet: data.wallet,
        })
    }

    return () =>
      openDrawer({
        owner: 'plan',
        planId: parent.id,
        currency: data.wallet.currency,
        isCodeLocked: parent.isLocked,
        wallet: data.wallet,
      })
  }

  const openEditDrawer = getEditDrawerOpener()

  const getTopUpDrawerOpener = (): (() => void) | undefined => {
    if (!canUpdate || data.owner !== 'contract' || !data.isTopUpOpen) return undefined

    const { id, currency, topUpMinAmountCents, topUpMaxAmountCents } = data.wallet

    return () =>
      openTopUpDrawer({ walletId: id, currency, topUpMinAmountCents, topUpMaxAmountCents })
  }

  const openWalletTopUpDrawer = getTopUpDrawerOpener()

  const getActionMenuItems = (): MainHeaderDropdownItem[] => {
    if (!canUpdate) return []

    const editItems: MainHeaderDropdownItem[] = openEditDrawer
      ? [
          {
            label: translate('text_62e161ceb87c201025388aa2'),
            dataTest: WALLET_DETAILS_EDIT_TEST_ID,
            onClick: (closePopper) => {
              openEditDrawer()
              closePopper()
            },
          },
        ]
      : []

    if (data.owner === 'contract') {
      const topUpItems: MainHeaderDropdownItem[] = openWalletTopUpDrawer
        ? [
            {
              label: translate('text_1741253143637fb7iatyka9w'),
              dataTest: WALLET_DETAILS_TOP_UP_TEST_ID,
              onClick: (closePopper) => {
                openWalletTopUpDrawer()
                closePopper()
              },
            },
          ]
        : []

      return [...topUpItems, ...editItems]
    }

    return [
      ...editItems,
      {
        label: translate('text_1797929926972cxvf9rsr1s7'),
        dataTest: WALLET_DETAILS_DELETE_TEST_ID,
        onClick: (closePopper) => {
          openDeletePlanWalletDialog(wallet.id, () => navigate(parentWalletsPath))
          closePopper()
        },
      },
    ]
  }

  const actionMenuItems = getActionMenuItems()
  const actionItems: MainHeaderAction[] = actionMenuItems.length
    ? [
        {
          type: 'dropdown',
          label: translate('text_626162c62f790600f850b6fe'),
          dataTest: WALLET_DETAILS_ACTIONS_TEST_ID,
          items: actionMenuItems,
        },
      ]
    : []

  const renderSection = (): ReactNode => {
    if (activeSection === WalletOverviewSectionsEnum.metadata) {
      return (
        <WalletMetadataSection
          owner={owner}
          walletId={wallet.id}
          metadata={wallet.metadata ?? []}
          canEdit={canEditSections}
        />
      )
    }

    if (activeSection === WalletOverviewSectionsEnum.walletTransactions) {
      return (
        <ContractWalletTransactionsSection walletId={wallet.id} onTopUp={openWalletTopUpDrawer} />
      )
    }

    if (activeSection === WalletOverviewSectionsEnum.creditAllocation) {
      return <CreditAllocationsSection wallet={creditAllocationWallet} canEdit={canEditSections} />
    }

    if (activeSection === WalletOverviewSectionsEnum.walletAlerts) {
      return (
        <WalletAlertsSection wallet={{ ...sectionWalletBase, owner }} canEdit={canEditSections} />
      )
    }

    return (
      <WalletOverviewSection
        wallet={wallet}
        appliedRateCards={data.appliedRateCards}
        onEdit={openEditDrawer}
      />
    )
  }

  return (
    <>
      <MainHeader.Configure
        snapshotKey={JSON.stringify([
          data,
          canUpdate,
          activeSection,
          creditAllocationsCount,
          walletAlertsCount,
        ])}
        breadcrumb={[
          { label: translate(config.rootLabelKey), path: config.rootPath },
          { label: parent.name, path: parentWalletsPath },
          { label: translate('text_62d175066d2dbf1d50bc9384') },
        ]}
        entity={{
          viewName: wallet.name || wallet.code,
          metadata: <TypographyWithCopy>{wallet.code}</TypographyWithCopy>,
        }}
        actions={{ items: actionItems }}
        tabs={[
          {
            title: translate('text_628cf761cbe6820138b8f2e4'),
            link: overviewPath,
            match: [
              config.buildWalletPath(walletPathParams),
              overviewPath,
              getSectionPath(WalletOverviewSectionsEnum.walletTransactions),
              getSectionPath(WalletOverviewSectionsEnum.metadata),
              getSectionPath(WalletOverviewSectionsEnum.creditAllocation),
              getSectionPath(WalletOverviewSectionsEnum.walletAlerts),
            ],
            dataTest: WALLET_DETAILS_OVERVIEW_TAB_TEST_ID,
            content: (
              <DetailsPage.Container
                className={
                  activeSection === WalletOverviewSectionsEnum.walletOverview ? 'pt-6' : 'pb-0 pt-6'
                }
              >
                <div className="flex gap-12">
                  <WalletOverviewNav
                    owner={owner}
                    activeSection={activeSection}
                    metadataCount={wallet.metadata?.length ?? 0}
                    creditAllocationsCount={creditAllocationsCount}
                    walletAlertsCount={walletAlertsCount}
                    getSectionPath={getSectionPath}
                  />
                  <div className="min-w-0 flex-1">{renderSection()}</div>
                </div>
              </DetailsPage.Container>
            ),
          },
          {
            title: translate('text_1747314141347qq6rasuxisl'),
            link: config.buildWalletPath({
              ...walletPathParams,
              tab: WalletDetailsTabsOptionsEnum.activityLogs,
            }),
            dataTest: WALLET_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID,
            content: (
              <DetailsPage.Container className="flex-1 pb-0 pt-6">
                <WalletActivityLogs
                  resourceType={config.activityLogResourceType}
                  resourceId={wallet.id}
                  subtitle={translate('text_1798024002955djoqop50e20')}
                />
              </DetailsPage.Container>
            ),
            hidden: !isPremium || !hasPermissions(['auditLogsView']),
          },
        ]}
      />

      {activeTabContent}
    </>
  )
}

export const WalletDetailsView = ({
  owner,
  data,
  loading,
  hasError,
}: WalletDetailsViewProps): JSX.Element => {
  if (!data) {
    return (
      <AppliedRateCardDetailsPlaceholder
        context={owner}
        loading={loading}
        hasError={hasError}
        lastCrumbLabelKey="text_62d175066d2dbf1d50bc9384"
      />
    )
  }

  return <WalletDetailsContent data={data} />
}
