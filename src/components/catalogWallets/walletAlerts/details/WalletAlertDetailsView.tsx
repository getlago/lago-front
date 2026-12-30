import { gql } from '@apollo/client'

import { useDeleteAlertDialog } from '~/components/alerts/DeleteAlertDialog'
import { AppliedRateCardDetailsPlaceholder } from '~/components/appliedRateCards/details/AppliedRateCardDetailsPlaceholder'
import { WalletOwner } from '~/components/catalogWallets/details/types'
import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { useWalletAlertDrawer } from '~/components/catalogWallets/walletAlerts/drawer/useWalletAlertDrawer'
import { WalletAlertWallet } from '~/components/catalogWallets/walletAlerts/types'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderAction } from '~/components/MainHeader/types'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { useNavigate } from '~/core/router'
import { WalletAlertForDetailsFragment, WalletAlertForDrawerFragmentDoc } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'

import { WalletAlertOverview } from './WalletAlertOverview'

gql`
  fragment WalletAlertForDetails on WalletAlert {
    id
    name
    code
    walletId
    ...WalletAlertForDrawer
  }

  ${WalletAlertForDrawerFragmentDoc}
`

export const WALLET_ALERT_DETAILS_ACTIONS_TEST_ID = 'wallet-alert-details-actions'
export const WALLET_ALERT_DETAILS_EDIT_TEST_ID = 'wallet-alert-details-edit'
export const WALLET_ALERT_DETAILS_DELETE_TEST_ID = 'wallet-alert-details-delete'

export type WalletAlertDetailsData = {
  wallet: WalletAlertWallet
  parentName: string
  walletName: string
  isReadOnly: boolean
  alert: WalletAlertForDetailsFragment
}

type WalletAlertDetailsViewProps = {
  owner: WalletOwner
  data: WalletAlertDetailsData | undefined
  loading: boolean
  hasError: boolean
}

const WalletAlertDetailsContent = ({ data }: { data: WalletAlertDetailsData }): JSX.Element => {
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { openDrawer } = useWalletAlertDrawer()
  const { openDeleteAlertDialog } = useDeleteAlertDialog()

  const { wallet, parentName, walletName, isReadOnly, alert } = data
  const { owner, parentId, walletId } = wallet
  const config = WALLET_DETAILS_CONFIG[owner]
  const canEdit = hasPermissions([config.updatePermission]) && !isReadOnly

  const alertsPath = config.buildWalletSectionPath({
    parentId,
    walletId,
    section: WalletOverviewSectionsEnum.walletAlerts,
  })

  const openEditDrawer = (): void => openDrawer({ wallet, alert })

  const actions: MainHeaderAction[] = canEdit
    ? [
        {
          type: 'dropdown',
          label: translate('text_626162c62f790600f850b6fe'),
          dataTest: WALLET_ALERT_DETAILS_ACTIONS_TEST_ID,
          items: [
            {
              label: translate('text_1746546924392wfvshvfrjos'),
              dataTest: WALLET_ALERT_DETAILS_EDIT_TEST_ID,
              onClick: (closePopper) => {
                openEditDrawer()
                closePopper()
              },
            },
            {
              label: translate('text_17465469243924wwxl5pgoxi'),
              dataTest: WALLET_ALERT_DETAILS_DELETE_TEST_ID,
              onClick: (closePopper) => {
                openDeleteAlertDialog({
                  alertKind: owner === 'contract' ? 'contractWallet' : 'planWallet',
                  id: alert.id,
                  onDeleted: () => navigate(alertsPath),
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
          { label: walletName, path: alertsPath },
          { label: translate('text_17986397799097gkcwbr1z22') },
        ]}
        entity={{
          viewName: alert.name || alert.code,
          metadata: <TypographyWithCopy>{alert.code}</TypographyWithCopy>,
        }}
        actions={{ items: actions }}
      />

      <DetailsPage.Container className="pt-12">
        <WalletAlertOverview
          alert={alert}
          currency={wallet.currency}
          onEdit={canEdit ? openEditDrawer : undefined}
        />
      </DetailsPage.Container>
    </>
  )
}

export const WalletAlertDetailsView = ({
  owner,
  data,
  loading,
  hasError,
}: WalletAlertDetailsViewProps): JSX.Element => {
  if (!data) {
    return (
      <AppliedRateCardDetailsPlaceholder
        context={owner}
        loading={loading}
        hasError={hasError}
        lastCrumbLabelKey="text_17986397799097gkcwbr1z22"
      />
    )
  }

  return <WalletAlertDetailsContent data={data} />
}
