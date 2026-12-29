import { gql } from '@apollo/client'

import { AppliedRateCardDetailsPlaceholder } from '~/components/appliedRateCards/details/AppliedRateCardDetailsPlaceholder'
import { WalletActivityLogs } from '~/components/catalogWallets/details/WalletActivityLogs'
import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderAction } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import {
  WalletDetailsTabsOptionsEnum,
  WalletOverviewSectionsEnum,
} from '~/core/constants/tabsOptions'
import { useNavigate } from '~/core/router'
import {
  CreditAllocationForDetailsFragment,
  CreditAllocationForDrawerFragmentDoc,
  CreditAllocationForOverviewFragmentDoc,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { usePermissions } from '~/hooks/usePermissions'

import {
  CreditAllocationOverview,
  CreditAllocationOverviewRateCard,
} from './CreditAllocationOverview'

import { useCreditAllocationDrawer } from '../drawer/useCreditAllocationDrawer'
import { CreditAllocationWallet } from '../types'
import { useDeleteCreditAllocationDialog } from '../useDeleteCreditAllocationDialog'

gql`
  fragment CreditAllocationForDetails on WalletCreditAllocation {
    id
    walletId
    ...CreditAllocationForDrawer
    ...CreditAllocationForOverview
  }

  ${CreditAllocationForDrawerFragmentDoc}
  ${CreditAllocationForOverviewFragmentDoc}
`

export const CREDIT_ALLOCATION_DETAILS_ACTIONS_TEST_ID = 'credit-allocation-details-actions'
export const CREDIT_ALLOCATION_DETAILS_EDIT_TEST_ID = 'credit-allocation-details-edit'
export const CREDIT_ALLOCATION_DETAILS_DELETE_TEST_ID = 'credit-allocation-details-delete'
export const CREDIT_ALLOCATION_DETAILS_OVERVIEW_TAB_TEST_ID =
  'credit-allocation-details-overview-tab'
export const CREDIT_ALLOCATION_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID =
  'credit-allocation-details-activity-logs-tab'

export type CreditAllocationDetailsData = {
  wallet: CreditAllocationWallet
  parentName: string
  walletName: string
  isReadOnly: boolean
  allocation: CreditAllocationForDetailsFragment
  appliedRateCards: CreditAllocationOverviewRateCard[]
}

type CreditAllocationDetailsViewProps = {
  owner: CreditAllocationWallet['owner']
  data: CreditAllocationDetailsData | undefined
  loading: boolean
  hasError: boolean
}

const CreditAllocationDetailsContent = ({
  data,
}: {
  data: CreditAllocationDetailsData
}): JSX.Element => {
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { isPremium } = useCurrentUser()
  const { hasPermissions } = usePermissions()
  const { openDrawer } = useCreditAllocationDrawer()
  const { openDeleteCreditAllocationDialog } = useDeleteCreditAllocationDialog()
  const activeTabContent = useMainHeaderTabContent()

  const { wallet, parentName, walletName, isReadOnly, allocation, appliedRateCards } = data
  const { owner, parentId, walletId } = wallet
  const config = WALLET_DETAILS_CONFIG[owner]
  const canEdit = hasPermissions([config.updatePermission]) && !isReadOnly

  const allocationPathParams = { parentId, walletId, creditAllocationId: allocation.id }
  const overviewPath = config.buildCreditAllocationPath({
    ...allocationPathParams,
    tab: WalletDetailsTabsOptionsEnum.overview,
  })
  const allocationsPath = config.buildWalletSectionPath({
    parentId,
    walletId,
    section: WalletOverviewSectionsEnum.creditAllocation,
  })

  const openEditDrawer = (): void => openDrawer({ wallet, allocation })

  const actions: MainHeaderAction[] = canEdit
    ? [
        {
          type: 'dropdown',
          label: translate('text_626162c62f790600f850b6fe'),
          dataTest: CREDIT_ALLOCATION_DETAILS_ACTIONS_TEST_ID,
          items: [
            {
              label: translate('text_1798547015980ofxbh8jxwdm'),
              dataTest: CREDIT_ALLOCATION_DETAILS_EDIT_TEST_ID,
              onClick: (closePopper) => {
                openEditDrawer()
                closePopper()
              },
            },
            {
              label: translate('text_1798547015981wp1t7e0z28j'),
              dataTest: CREDIT_ALLOCATION_DETAILS_DELETE_TEST_ID,
              onClick: (closePopper) => {
                openDeleteCreditAllocationDialog({
                  owner,
                  id: allocation.id,
                  onDeleted: () => navigate(allocationsPath),
                })
                closePopper()
              },
            },
          ],
        },
      ]
    : []

  return (
    <>
      <MainHeader.Configure
        snapshotKey={JSON.stringify([data, canEdit])}
        breadcrumb={[
          { label: translate(config.rootLabelKey), path: config.rootPath },
          { label: parentName, path: config.buildParentWalletsPath(parentId) },
          { label: walletName, path: allocationsPath },
          { label: translate('text_1798463553729tjnerq3xr5i') },
        ]}
        entity={{
          viewName: allocation.code,
          metadata: <TypographyWithCopy>{allocation.code}</TypographyWithCopy>,
        }}
        actions={{ items: actions }}
        tabs={[
          {
            title: translate('text_628cf761cbe6820138b8f2e4'),
            link: overviewPath,
            match: [config.buildCreditAllocationPath(allocationPathParams), overviewPath],
            dataTest: CREDIT_ALLOCATION_DETAILS_OVERVIEW_TAB_TEST_ID,
            content: (
              <DetailsPage.Container className="pt-12">
                <CreditAllocationOverview
                  owner={owner}
                  allocation={allocation}
                  appliedRateCards={appliedRateCards}
                  onEdit={canEdit ? openEditDrawer : undefined}
                />
              </DetailsPage.Container>
            ),
          },
          {
            title: translate('text_1747314141347qq6rasuxisl'),
            link: config.buildCreditAllocationPath({
              ...allocationPathParams,
              tab: WalletDetailsTabsOptionsEnum.activityLogs,
            }),
            dataTest: CREDIT_ALLOCATION_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID,
            content: (
              <DetailsPage.Container className="flex-1 pb-0 pt-12">
                <WalletActivityLogs
                  resourceType={config.creditAllocationActivityLogResourceType}
                  resourceId={allocation.id}
                  subtitle={translate('text_1798547015983m2njijzaidf')}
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

export const CreditAllocationDetailsView = ({
  owner,
  data,
  loading,
  hasError,
}: CreditAllocationDetailsViewProps): JSX.Element => {
  if (!data) {
    return (
      <AppliedRateCardDetailsPlaceholder
        context={owner}
        loading={loading}
        hasError={hasError}
        lastCrumbLabelKey="text_1798463553729tjnerq3xr5i"
      />
    )
  }

  return <CreditAllocationDetailsContent data={data} />
}
