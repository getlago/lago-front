import { gql } from '@apollo/client'
import { useParams } from 'react-router'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import {
  WalletAlertDetailsData,
  WalletAlertDetailsView,
} from '~/components/catalogWallets/walletAlerts/details/WalletAlertDetailsView'
import { hasDefinedGQLError } from '~/core/apolloClient'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import {
  LagoApiError,
  useGetPlanWalletAlertForDetailsQuery,
  WalletAlertForDetailsFragmentDoc,
} from '~/generated/graphql'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'

gql`
  query getPlanWalletAlertForDetails($alertId: ID!, $walletId: ID!, $catalogPlanId: ID!) {
    planWalletAlert(id: $alertId) {
      id
      ...WalletAlertForDetails
    }
    planWallet(id: $walletId) {
      id
      name
      code
      currency
    }
    catalogPlan(id: $catalogPlanId) {
      id
      name
    }
  }

  ${WalletAlertForDetailsFragmentDoc}
`

const CatalogPlanWalletAlertDetails = (): JSX.Element | null => {
  const { catalogPlanId = '', walletId = '', alertId = '' } = useParams()

  const { data, loading, error } = useGetPlanWalletAlertForDetailsQuery({
    variables: { alertId, walletId, catalogPlanId },
    skip: !alertId || !walletId || !catalogPlanId,
    errorPolicy: 'all',
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  const getDetailsData = (): WalletAlertDetailsData | undefined => {
    const { planWalletAlert: alert, planWallet, catalogPlan } = data ?? {}

    if (!planWallet || !catalogPlan || alert?.walletId !== planWallet.id) return undefined

    return {
      wallet: {
        owner: 'plan',
        parentId: catalogPlan.id,
        walletId: planWallet.id,
        currency: planWallet.currency,
      },
      parentName: catalogPlan.name,
      walletName: planWallet.name || planWallet.code,
      isReadOnly: false,
      alert,
    }
  }

  const detailsData = getDetailsData()
  const isMismatch = !!data && !error && !detailsData
  const hasWallet = !!data?.planWallet

  useNotFoundRedirect({
    error,
    loading,
    notFound: isMismatch,
    redirectTo: hasWallet
      ? WALLET_DETAILS_CONFIG.plan.buildWalletSectionPath({
          parentId: catalogPlanId,
          walletId,
          section: WalletOverviewSectionsEnum.walletAlerts,
        })
      : WALLET_DETAILS_CONFIG.plan.buildParentWalletsPath(catalogPlanId),
    translateKey: hasWallet ? 'text_1737477631498hwm4np3kbnd' : 'text_1798024002955qtfbuqc0824',
  })

  if (isMismatch || hasDefinedGQLError('NotFound', error)) return null

  return (
    <WalletAlertDetailsView owner="plan" data={detailsData} loading={loading} hasError={!!error} />
  )
}

export default CatalogPlanWalletAlertDetails
