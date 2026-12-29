import { gql } from '@apollo/client'
import { useParams } from 'react-router'

import { toContractWalletDetailsData } from '~/components/catalogWallets/details/toWalletDetailsData'
import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { WalletDetailsView } from '~/components/catalogWallets/details/WalletDetailsView'
import { hasDefinedGQLError } from '~/core/apolloClient'
import { CONTRACTS_ROUTE } from '~/core/router'
import {
  ContractWalletForDetailsOverviewFragmentDoc,
  ContractWalletForWalletDrawerFragmentDoc,
  ContractWalletMetadataForSectionFragmentDoc,
  LagoApiError,
  useGetContractWalletForDetailsQuery,
} from '~/generated/graphql'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'

gql`
  fragment ContractWalletForDetails on ContractWallet {
    id
    ...ContractWalletForWalletDrawer
    ...ContractWalletForDetailsOverview
    ...ContractWalletMetadataForSection
    contract {
      id
      name
      externalId
      status
      endedAt
      terminatedAt
      plan {
        id
        name
      }
    }
  }

  query getContractWalletForDetails($walletId: ID!, $contractId: ID!, $limit: Int) {
    contractWallet(id: $walletId) {
      id
      ...ContractWalletForDetails
    }
    contract(id: $contractId) {
      id
    }
    contractAppliedRateCards(contractId: $contractId, limit: $limit) {
      collection {
        id
        product {
          id
          name
          code
          invoiceDisplayName
          productType
          productCategory {
            id
            name
            code
            invoiceDisplayName
          }
        }
        rateCard {
          id
          productFilter {
            id
            name
            code
            invoiceDisplayName
          }
        }
      }
    }
  }

  ${ContractWalletForWalletDrawerFragmentDoc}
  ${ContractWalletForDetailsOverviewFragmentDoc}
  ${ContractWalletMetadataForSectionFragmentDoc}
`

const APPLIED_RATE_CARDS_LIMIT = 99999

const ContractWalletDetails = (): JSX.Element | null => {
  const { id = '', walletId = '' } = useParams()

  const { data, loading, error } = useGetContractWalletForDetailsQuery({
    variables: { walletId, contractId: id, limit: APPLIED_RATE_CARDS_LIMIT },
    skip: !walletId || !id,
    errorPolicy: 'all',
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  const detailsData = toContractWalletDetailsData({
    wallet: data?.contractWallet,
    contractId: id,
    appliedRateCards: data?.contractAppliedRateCards.collection ?? [],
  })

  const isMismatch = !!data && !error && !detailsData
  const hasContract = !!data?.contract

  useNotFoundRedirect({
    error,
    loading,
    notFound: isMismatch,
    redirectTo: hasContract
      ? WALLET_DETAILS_CONFIG.contract.buildParentWalletsPath(id)
      : CONTRACTS_ROUTE,
    translateKey: hasContract ? 'text_1798024002955qtfbuqc0824' : 'text_1789723302114t5f7dka9914',
  })

  if (isMismatch || hasDefinedGQLError('NotFound', error)) return null

  return (
    <WalletDetailsView owner="contract" data={detailsData} loading={loading} hasError={!!error} />
  )
}

export default ContractWalletDetails
