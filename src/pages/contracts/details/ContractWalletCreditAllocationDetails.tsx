import { gql } from '@apollo/client'
import { useParams } from 'react-router'

import {
  CreditAllocationDetailsData,
  CreditAllocationDetailsView,
} from '~/components/catalogWallets/creditAllocations/details/CreditAllocationDetailsView'
import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { getContractDisplayName } from '~/components/contracts/getContractDisplayName'
import { hasDefinedGQLError } from '~/core/apolloClient'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { CONTRACTS_ROUTE } from '~/core/router'
import {
  CreditAllocationForDetailsFragmentDoc,
  LagoApiError,
  ProductFilterForCreditAllocationOverviewFragmentDoc,
  ProductForCreditAllocationOverviewFragmentDoc,
  useGetContractWalletCreditAllocationForDetailsQuery,
} from '~/generated/graphql'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'

import { isContractAlertsReadOnly } from './ContractAlertsSection'

gql`
  query getContractWalletCreditAllocationForDetails(
    $creditAllocationId: ID!
    $walletId: ID!
    $contractId: ID!
    $limit: Int
  ) {
    contractWalletCreditAllocation(id: $creditAllocationId) {
      id
      ...CreditAllocationForDetails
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
    contractAppliedRateCards(contractId: $contractId, limit: $limit) {
      collection {
        id
        createdAt
        product {
          id
          ...ProductForCreditAllocationOverview
        }
        rateCard {
          id
          productFilter {
            id
            ...ProductFilterForCreditAllocationOverview
          }
        }
      }
    }
  }

  ${CreditAllocationForDetailsFragmentDoc}
  ${ProductForCreditAllocationOverviewFragmentDoc}
  ${ProductFilterForCreditAllocationOverviewFragmentDoc}
`

const APPLIED_RATE_CARDS_LIMIT = 99999

const ContractWalletCreditAllocationDetails = (): JSX.Element | null => {
  const { id: contractId = '', walletId = '', creditAllocationId = '' } = useParams()

  const { data, loading, error } = useGetContractWalletCreditAllocationForDetailsQuery({
    variables: { creditAllocationId, walletId, contractId, limit: APPLIED_RATE_CARDS_LIMIT },
    skip: !creditAllocationId || !walletId || !contractId,
    errorPolicy: 'all',
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  const contractWallet =
    data?.contractWallet?.contract.id === contractId ? data.contractWallet : undefined

  const getDetailsData = (): CreditAllocationDetailsData | undefined => {
    const allocation = data?.contractWalletCreditAllocation

    if (!contractWallet || allocation?.walletId !== contractWallet.id) return undefined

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
      allocation,
      appliedRateCards: data?.contractAppliedRateCards.collection ?? [],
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
          section: WalletOverviewSectionsEnum.creditAllocation,
        }),
        translateKey: 'text_1798547015983civmn24by4u',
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
    <CreditAllocationDetailsView
      owner="contract"
      data={detailsData}
      loading={loading}
      hasError={!!error}
    />
  )
}

export default ContractWalletCreditAllocationDetails
