import { gql } from '@apollo/client'
import { useParams } from 'react-router'

import {
  CreditAllocationDetailsData,
  CreditAllocationDetailsView,
} from '~/components/catalogWallets/creditAllocations/details/CreditAllocationDetailsView'
import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { hasDefinedGQLError } from '~/core/apolloClient'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import {
  CreditAllocationForDetailsFragmentDoc,
  LagoApiError,
  ProductFilterForCreditAllocationOverviewFragmentDoc,
  ProductForCreditAllocationOverviewFragmentDoc,
  useGetPlanWalletCreditAllocationForDetailsQuery,
} from '~/generated/graphql'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'

gql`
  query getPlanWalletCreditAllocationForDetails(
    $creditAllocationId: ID!
    $walletId: ID!
    $catalogPlanId: ID!
    $limit: Int
  ) {
    planWalletCreditAllocation(id: $creditAllocationId) {
      id
      ...CreditAllocationForDetails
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
      attachedToContracts
    }
    planAppliedRateCards(planId: $catalogPlanId, limit: $limit) {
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

const CatalogPlanWalletCreditAllocationDetails = (): JSX.Element | null => {
  const { catalogPlanId = '', walletId = '', creditAllocationId = '' } = useParams()

  const { data, loading, error } = useGetPlanWalletCreditAllocationForDetailsQuery({
    variables: { creditAllocationId, walletId, catalogPlanId, limit: APPLIED_RATE_CARDS_LIMIT },
    skip: !creditAllocationId || !walletId || !catalogPlanId,
    errorPolicy: 'all',
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  const getDetailsData = (): CreditAllocationDetailsData | undefined => {
    const { planWalletCreditAllocation: allocation, planWallet, catalogPlan } = data ?? {}

    if (!planWallet || !catalogPlan || allocation?.walletId !== planWallet.id) return undefined

    return {
      wallet: {
        owner: 'plan',
        parentId: catalogPlan.id,
        walletId: planWallet.id,
        currency: planWallet.currency,
        isCodeLocked: catalogPlan.attachedToContracts,
      },
      parentName: catalogPlan.name,
      walletName: planWallet.name || planWallet.code,
      isReadOnly: false,
      allocation,
      appliedRateCards: data?.planAppliedRateCards.collection ?? [],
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
          section: WalletOverviewSectionsEnum.creditAllocation,
        })
      : WALLET_DETAILS_CONFIG.plan.buildParentWalletsPath(catalogPlanId),
    translateKey: hasWallet ? 'text_1798547015983civmn24by4u' : 'text_1798024002955qtfbuqc0824',
  })

  if (isMismatch || hasDefinedGQLError('NotFound', error)) return null

  return (
    <CreditAllocationDetailsView
      owner="plan"
      data={detailsData}
      loading={loading}
      hasError={!!error}
    />
  )
}

export default CatalogPlanWalletCreditAllocationDetails
