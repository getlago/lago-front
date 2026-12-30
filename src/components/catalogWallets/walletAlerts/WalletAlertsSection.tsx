import { gql } from '@apollo/client'

import { useDeleteAlertDialog } from '~/components/alerts/DeleteAlertDialog'
import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { Chip } from '~/components/designSystem/Chip'
import { buildSearchAwareTablePlaceholder } from '~/components/designSystem/Table/buildSearchAwareTablePlaceholder'
import { Table, TableColumn } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { Typography } from '~/components/designSystem/Typography'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import {
  useGetContractWalletAlertsForSectionQuery,
  useGetPlanWalletAlertsForSectionQuery,
  WalletAlertForDrawerFragmentDoc,
  WalletAlertForSectionFragment,
  WalletAlertTypeEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { useWalletAlertDrawer } from './drawer/useWalletAlertDrawer'
import { WalletAlertWallet } from './types'
import { WALLET_ALERT_TYPE_TRANSLATION_KEYS } from './walletAlertHelpers'

gql`
  fragment WalletAlertForSection on WalletAlert {
    id
    name
    code
    alertType
    ...WalletAlertForDrawer
  }

  query getPlanWalletAlertsForSection($planWalletId: ID!) {
    planWalletAlerts(planWalletId: $planWalletId) {
      collection {
        ...WalletAlertForSection
      }
    }
  }

  query getContractWalletAlertsForSection($contractWalletId: ID!) {
    contractWalletAlerts(contractWalletId: $contractWalletId) {
      collection {
        ...WalletAlertForSection
      }
    }
  }

  ${WalletAlertForDrawerFragmentDoc}
`

export const WALLET_ALERTS_CREATE_TEST_ID = 'wallet-alerts-create'
export const WALLET_ALERTS_EDIT_ACTION_TEST_ID = 'wallet-alerts-edit-action'
export const WALLET_ALERTS_DELETE_ACTION_TEST_ID = 'wallet-alerts-delete-action'

const EMPTY_TITLE_KEY = 'text_1795702994442lrhuqa6ghhj'

type WalletAlertsSectionProps = {
  wallet: WalletAlertWallet
  canEdit: boolean
}

export const WalletAlertsSection = ({ wallet, canEdit }: WalletAlertsSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { openDrawer } = useWalletAlertDrawer()
  const { openDeleteAlertDialog } = useDeleteAlertDialog()
  const { owner, parentId, walletId } = wallet
  const isContract = owner === 'contract'

  const planResult = useGetPlanWalletAlertsForSectionQuery({
    variables: { planWalletId: walletId },
    skip: isContract,
    notifyOnNetworkStatusChange: true,
    fetchPolicy: 'network-only',
    nextFetchPolicy: 'network-only',
  })
  const contractResult = useGetContractWalletAlertsForSectionQuery({
    variables: { contractWalletId: walletId },
    skip: !isContract,
    notifyOnNetworkStatusChange: true,
    fetchPolicy: 'network-only',
    nextFetchPolicy: 'network-only',
  })
  const { loading, error } = isContract ? contractResult : planResult
  const alerts = isContract
    ? contractResult.data?.contractWalletAlerts.collection
    : planResult.data?.planWalletAlerts.collection

  const usedAlertTypes = alerts?.map(({ alertType }) => alertType) ?? []
  const hasEveryType = Object.values(WalletAlertTypeEnum).every((type) =>
    usedAlertTypes.includes(type),
  )

  const columns: TableColumn<WalletAlertForSectionFragment>[] = [
    {
      key: 'name',
      maxSpace: true,
      minWidth: 200,
      title: translate('text_1773051593208t1k4f2qw7z9'),
      content: ({ name, code }) => (
        <div className="flex flex-col">
          <Typography variant="bodyHl" color="grey700" noWrap>
            {name || '-'}
          </Typography>
          <Typography variant="caption" color="grey600" noWrap>
            {code}
          </Typography>
        </div>
      ),
    },
    {
      key: 'alertType',
      minWidth: 140,
      title: translate('text_6560809c38fb9de88d8a52fb'),
      content: ({ alertType }) => (
        <Chip label={translate(WALLET_ALERT_TYPE_TRANSLATION_KEYS[alertType])} color="grey700" />
      ),
    },
  ]

  const getRowActions = (
    alert: WalletAlertForSectionFragment,
  ): ActionItem<WalletAlertForSectionFragment>[] => [
    {
      title: translate('text_1746546924392wfvshvfrjos'),
      startIcon: 'pen',
      dataTest: WALLET_ALERTS_EDIT_ACTION_TEST_ID,
      onAction: () => openDrawer({ wallet, alert }),
    },
    {
      title: translate('text_17465469243924wwxl5pgoxi'),
      startIcon: 'trash',
      dataTest: WALLET_ALERTS_DELETE_ACTION_TEST_ID,
      onAction: () =>
        openDeleteAlertDialog({
          alertKind: isContract ? 'contractWallet' : 'planWallet',
          id: alert.id,
        }),
    },
  ]

  return (
    <section className="flex flex-col gap-6">
      <SectionHeader
        title={translate('text_1773051593208etigz7rxlhp')}
        description={translate('text_1798639779908oxngoetma1i')}
        contentClassName="gap-2"
        action={{
          label: translate('text_1747917472538el8fg31n3i8'),
          dataTest: WALLET_ALERTS_CREATE_TEST_ID,
          hidden: !canEdit,
          disabled: !alerts || hasEveryType,
          onClick: () => openDrawer({ wallet, usedAlertTypes }),
        }}
      />

      <Table
        name="wallet-alerts"
        data={alerts ?? []}
        isLoading={loading}
        hasError={!!error}
        placeholder={buildSearchAwareTablePlaceholder({
          translate,
          hasSearchTerm: false,
          noResultTitleKey: EMPTY_TITLE_KEY,
          emptyTitleKey: EMPTY_TITLE_KEY,
          emptySubtitleKey: isContract
            ? 'text_17957029944424sxnh050euf'
            : 'text_1798639779909u36mqjoezig',
        })}
        containerSize={0}
        containerClassName="h-auto shrink-0 -mb-px border-t border-grey-300"
        rowSize={72}
        onRowActionLink={({ id }) =>
          WALLET_DETAILS_CONFIG[owner].buildWalletAlertPath({ parentId, walletId, alertId: id })
        }
        columns={columns}
        actionColumnTooltip={() => translate('text_6256de3bba111e00b3bfa51b')}
        actionColumn={canEdit ? getRowActions : undefined}
      />
    </section>
  )
}
