import { gql } from '@apollo/client'

import { intlFormatDateTime } from '~/core/timezone'
import {
  ContractAppliedRateCardForAppliedRateCardsTableFragmentDoc,
  ContractAppliedRateCardForDetailsFragment,
  GetContractAppliedRateCardForDetailsQueryResult,
  LagoApiError,
  ProductCategoryForCatalogRelationsFragmentDoc,
  ProductFilterForCatalogRelationsFragmentDoc,
  ProductForAppliedRateCardDrawerFragmentDoc,
  ProductForCatalogRelationsFragmentDoc,
  RateCardForAppliedRateCardDrawerFragmentDoc,
  RatePhaseForDrawerFragmentDoc,
  useGetContractAppliedRateCardForDetailsQuery,
} from '~/generated/graphql'

gql`
  fragment ContractAppliedRateCardForDetails on ContractAppliedRateCard {
    id
    units
    billingScope
    scheduledUnits
    scheduledUnitsEffectiveAt
    effectiveDate
    contract {
      id
      name
      externalId
      status
      customer {
        id
        applicableTimezone
      }
      plan {
        id
        name
      }
    }
    ...ContractAppliedRateCardForAppliedRateCardsTable
    product {
      id
      ...ProductForAppliedRateCardDrawer
      ...ProductForCatalogRelations
      productCategory {
        id
        ...ProductCategoryForCatalogRelations
      }
    }
    rateCard {
      id
      ...RateCardForAppliedRateCardDrawer
      productFilter {
        id
        ...ProductFilterForCatalogRelations
      }
    }
    ratePhases {
      id
      ...RatePhaseForDrawer
    }
  }

  query getContractAppliedRateCardForDetails($appliedRateCardId: ID!) {
    contractAppliedRateCard(id: $appliedRateCardId) {
      id
      ...ContractAppliedRateCardForDetails
    }
  }

  ${ContractAppliedRateCardForAppliedRateCardsTableFragmentDoc}
  ${ProductForAppliedRateCardDrawerFragmentDoc}
  ${ProductForCatalogRelationsFragmentDoc}
  ${ProductCategoryForCatalogRelationsFragmentDoc}
  ${RateCardForAppliedRateCardDrawerFragmentDoc}
  ${ProductFilterForCatalogRelationsFragmentDoc}
  ${RatePhaseForDrawerFragmentDoc}
`

export const useContractAppliedRateCardForDetails = (
  appliedRateCardId: string,
): GetContractAppliedRateCardForDetailsQueryResult =>
  useGetContractAppliedRateCardForDetailsQuery({
    variables: { appliedRateCardId },
    skip: !appliedRateCardId,
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

export const getScheduledUnitsChange = (
  card: ContractAppliedRateCardForDetailsFragment,
): { units: number; date: string } | undefined => {
  if (typeof card.scheduledUnits !== 'number' || !card.scheduledUnitsEffectiveAt) return undefined

  return {
    units: card.scheduledUnits,
    date: intlFormatDateTime(card.scheduledUnitsEffectiveAt, {
      timezone: card.contract.customer.applicableTimezone,
    }).date,
  }
}
