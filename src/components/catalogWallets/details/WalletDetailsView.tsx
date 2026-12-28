import { ReactNode } from 'react'
import { useParams } from 'react-router'

import { AppliedRateCardDetailsPlaceholder } from '~/components/appliedRateCards/details/AppliedRateCardDetailsPlaceholder'
import { useWalletDrawer } from '~/components/catalogWallets/drawer/useWalletDrawer'
import { useDeletePlanWalletDialog } from '~/components/catalogWallets/useDeletePlanWalletDialog'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderAction, MainHeaderDropdownItem } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import {
  WalletDetailsTabsOptionsEnum,
  WalletOverviewSectionsEnum,
} from '~/core/constants/tabsOptions'
import { useNavigate } from '~/core/router'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { usePermissions } from '~/hooks/usePermissions'

import { WalletDetailsData, WalletOwner } from './types'
import { WalletActivityLogs } from './WalletActivityLogs'
import { WALLET_DETAILS_CONFIG } from './walletDetailsConfig'
import { WalletMetadataSection } from './WalletMetadataSection'
import { WalletOverviewNav } from './WalletOverviewNav'
import { WalletOverviewSection } from './WalletOverviewSection'

export const WALLET_DETAILS_ACTIONS_TEST_ID = 'wallet-details-actions'
export const WALLET_DETAILS_EDIT_TEST_ID = 'wallet-details-edit'
export const WALLET_DETAILS_DELETE_TEST_ID = 'wallet-details-delete'
export const WALLET_DETAILS_OVERVIEW_TAB_TEST_ID = 'wallet-details-overview-tab'
export const WALLET_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID = 'wallet-details-activity-logs-tab'

type WalletDetailsViewProps = {
  owner: WalletOwner
  data: WalletDetailsData | undefined
  loading: boolean
  hasError: boolean
}

const RENDERED_SECTIONS = [
  WalletOverviewSectionsEnum.walletOverview,
  WalletOverviewSectionsEnum.metadata,
]

const isOverviewSection = (value: string | undefined): value is WalletOverviewSectionsEnum =>
  RENDERED_SECTIONS.some((section) => section === value)

const WalletDetailsContent = ({ data }: { data: WalletDetailsData }): JSX.Element => {
  const { section } = useParams()
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { isPremium } = useCurrentUser()
  const { hasPermissions } = usePermissions()
  const { openDrawer } = useWalletDrawer()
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
  const activeSection = isOverviewSection(section)
    ? section
    : WalletOverviewSectionsEnum.walletOverview

  const canUpdate = hasPermissions([config.updatePermission])
  const isReadOnly = owner === 'contract' && parent.isLocked
  const canEditMetadata = canUpdate && !isReadOnly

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

  const getActionMenuItems = (onEdit: () => void): MainHeaderDropdownItem[] => {
    const editItem: MainHeaderDropdownItem = {
      label: translate('text_62e161ceb87c201025388aa2'),
      dataTest: WALLET_DETAILS_EDIT_TEST_ID,
      onClick: (closePopper) => {
        onEdit()
        closePopper()
      },
    }

    if (owner === 'contract') return [editItem]

    return [
      editItem,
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

  const actionItems: MainHeaderAction[] = openEditDrawer
    ? [
        {
          type: 'dropdown',
          label: translate('text_626162c62f790600f850b6fe'),
          dataTest: WALLET_DETAILS_ACTIONS_TEST_ID,
          items: getActionMenuItems(openEditDrawer),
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
          canEdit={canEditMetadata}
        />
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
        snapshotKey={JSON.stringify([data, canUpdate, activeSection])}
        breadcrumb={[
          { label: translate(config.rootLabelKey), path: config.rootPath },
          { label: parent.name, path: parentWalletsPath },
          { label: translate('text_62d175066d2dbf1d50bc9384') },
        ]}
        entity={{ viewName: wallet.name || wallet.code, metadata: wallet.code }}
        actions={{ items: actionItems }}
        tabs={[
          {
            title: translate('text_628cf761cbe6820138b8f2e4'),
            link: overviewPath,
            match: [
              config.buildWalletPath(walletPathParams),
              overviewPath,
              getSectionPath(WalletOverviewSectionsEnum.metadata),
            ],
            dataTest: WALLET_DETAILS_OVERVIEW_TAB_TEST_ID,
            content: (
              <DetailsPage.Container
                className={
                  activeSection === WalletOverviewSectionsEnum.metadata ? 'pb-0 pt-6' : 'pt-6'
                }
              >
                <div className="flex gap-12">
                  <WalletOverviewNav
                    activeSection={activeSection}
                    metadataCount={wallet.metadata?.length ?? 0}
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
                <WalletActivityLogs owner={owner} walletId={wallet.id} />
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
