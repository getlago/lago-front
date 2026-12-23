import { gql } from '@apollo/client'
import { useParams } from 'react-router'

import { toPlanWalletDetailsData } from '~/components/catalogWallets/details/toWalletDetailsData'
import {
  WALLET_DETAILS_CONFIG,
  WALLET_NOT_FOUND_TRANSLATION_KEY,
} from '~/components/catalogWallets/details/walletDetailsConfig'
import { WalletDetailsView } from '~/components/catalogWallets/details/WalletDetailsView'
import { hasDefinedGQLError } from '~/core/apolloClient'
import {
  LagoApiError,
  PlanWalletForDetailsOverviewFragmentDoc,
  PlanWalletForWalletDrawerFragmentDoc,
  PlanWalletMetadataForSectionFragmentDoc,
  useGetPlanWalletForDetailsQuery,
} from '~/generated/graphql'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'

gql`
  fragment PlanWalletForDetails on PlanWallet {
    id
    ...PlanWalletForWalletDrawer
    ...PlanWalletForDetailsOverview
    ...PlanWalletMetadataForSection
  }

  fragment CatalogPlanForWalletDetails on CatalogPlan {
    id
    name
    attachedToContracts
  }

  query getPlanWalletForDetails($walletId: ID!, $catalogPlanId: ID!, $limit: Int) {
    planWallet(id: $walletId) {
      id
      ...PlanWalletForDetails
    }
    catalogPlan(id: $catalogPlanId) {
      id
      ...CatalogPlanForWalletDetails
    }
    planAppliedRateCards(planId: $catalogPlanId, limit: $limit) {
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

  ${PlanWalletForWalletDrawerFragmentDoc}
  ${PlanWalletForDetailsOverviewFragmentDoc}
  ${PlanWalletMetadataForSectionFragmentDoc}
`

const APPLIED_RATE_CARDS_LIMIT = 99999

const CatalogPlanWalletDetails = (): JSX.Element | null => {
  const { catalogPlanId = '', walletId = '' } = useParams()

  const { data, loading, error } = useGetPlanWalletForDetailsQuery({
    variables: { walletId, catalogPlanId, limit: APPLIED_RATE_CARDS_LIMIT },
    skip: !walletId || !catalogPlanId,
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  const detailsData = toPlanWalletDetailsData({
    wallet: data?.planWallet,
    catalogPlan: data?.catalogPlan,
    catalogPlanId,
    appliedRateCards: data?.planAppliedRateCards.collection ?? [],
  })

  const isMismatch = !!data && !error && !detailsData

  useNotFoundRedirect({
    error,
    loading,
    notFound: isMismatch,
    redirectTo: WALLET_DETAILS_CONFIG.plan.buildParentWalletsPath(catalogPlanId),
    translateKey: WALLET_NOT_FOUND_TRANSLATION_KEY,
  })

  if (isMismatch || hasDefinedGQLError('NotFound', error)) return null

  return <WalletDetailsView owner="plan" data={detailsData} loading={loading} hasError={!!error} />
}

export default CatalogPlanWalletDetails
