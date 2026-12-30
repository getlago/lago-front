import { gql } from '@apollo/client'
import { useParams } from 'react-router'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import {
  WalletAlertDetailsData,
  WalletAlertDetailsView,
} from '~/components/catalogWallets/walletAlerts/details/WalletAlertDetailsView'
import { getContractDisplayName } from '~/components/contracts/getContractDisplayName'
import { hasDefinedGQLError } from '~/core/apolloClient'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { CONTRACTS_ROUTE } from '~/core/router'
import {
  LagoApiError,
  useGetContractWalletAlertForDetailsQuery,
  WalletAlertForDetailsFragmentDoc,
} from '~/generated/graphql'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'

import { isContractAlertsReadOnly } from './ContractAlertsSection'

gql`
  query getContractWalletAlertForDetails($alertId: ID!, $walletId: ID!, $contractId: ID!) {
    contractWalletAlert(id: $alertId) {
      id
      ...WalletAlertForDetails
    }
    contractWallet(id: $walletId) {
      id
      name
      code
      currency
      contract {
        id
        name
        externalId
        status
        plan {
          id
          name
        }
      }
    }
    contract(id: $contractId) {
      id
    }
  }

  ${WalletAlertForDetailsFragmentDoc}
`

const ContractWalletAlertDetails = (): JSX.Element | null => {
  const { id: contractId = '', walletId = '', alertId = '' } = useParams()

  const { data, loading, error } = useGetContractWalletAlertForDetailsQuery({
    variables: { alertId, walletId, contractId },
    skip: !alertId || !walletId || !contractId,
    errorPolicy: 'all',
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  const contractWallet =
    data?.contractWallet?.contract.id === contractId ? data.contractWallet : undefined

  const getDetailsData = (): WalletAlertDetailsData | undefined => {
    const alert = data?.contractWalletAlert

    if (!contractWallet || alert?.walletId !== contractWallet.id) return undefined

    return {
      wallet: {
        owner: 'contract',
        parentId: contractId,
        walletId: contractWallet.id,
        currency: contractWallet.currency,
      },
      parentName: getContractDisplayName(contractWallet.contract),
      walletName: contractWallet.name || contractWallet.code,
      isReadOnly: isContractAlertsReadOnly(contractWallet.contract.status),
      alert,
    }
  }

  const detailsData = getDetailsData()
  const isMismatch = !!data && !error && !detailsData

  const getNotFoundTarget = (): { redirectTo: string; translateKey: string } => {
    if (contractWallet) {
      return {
        redirectTo: WALLET_DETAILS_CONFIG.contract.buildWalletSectionPath({
          parentId: contractId,
          walletId,
          section: WalletOverviewSectionsEnum.walletAlerts,
        }),
        translateKey: 'text_1737477631498hwm4np3kbnd',
      }
    }

    if (data?.contract) {
      return {
        redirectTo: WALLET_DETAILS_CONFIG.contract.buildParentWalletsPath(contractId),
        translateKey: 'text_1798024002955qtfbuqc0824',
      }
    }

    return { redirectTo: CONTRACTS_ROUTE, translateKey: 'text_1789723302114t5f7dka9914' }
  }

  useNotFoundRedirect({ error, loading, notFound: isMismatch, ...getNotFoundTarget() })

  if (isMismatch || hasDefinedGQLError('NotFound', error)) return null

  return (
    <WalletAlertDetailsView
      owner="contract"
      data={detailsData}
      loading={loading}
      hasError={!!error}
    />
  )
}

export default ContractWalletAlertDetails
