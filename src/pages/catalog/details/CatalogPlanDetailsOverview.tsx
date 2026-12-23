import { gql } from '@apollo/client'
import { ReactNode } from 'react'
import { generatePath, useParams } from 'react-router'

import { useAppliedRateCardDrawer } from '~/components/appliedRateCards/drawers/appliedRateCard/useAppliedRateCardDrawer'
import {
  CatalogPlanDetailsTabsOptionsEnum,
  CatalogPlanOverviewSectionsEnum,
} from '~/core/constants/tabsOptions'
import { CATALOG_PLAN_DETAILS_ROUTE, useNavigate } from '~/core/router'
import {
  CatalogPlanMetadataForSectionFragment,
  CurrencyEnum,
  FeatureFlagEnum,
  useGetPlanWalletsCountForOverviewNavQuery,
} from '~/generated/graphql'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'

import { CatalogPlanMetadataSection } from './CatalogPlanMetadataSection'
import { CatalogPlanOverviewNav } from './CatalogPlanOverviewNav'
import { CatalogPlanOverviewSection } from './CatalogPlanOverviewSection'
import { CatalogPlanRateCardsSection } from './CatalogPlanRateCardsSection'
import { CatalogPlanWalletsSection } from './CatalogPlanWalletsSection'

gql`
  query getPlanWalletsCountForOverviewNav($planId: ID!) {
    planWallets(planId: $planId, limit: 1) {
      metadata {
        totalCount
      }
    }
  }
`

const isOverviewSection = (
  value: string | undefined,
  canViewWallets: boolean,
): value is CatalogPlanOverviewSectionsEnum =>
  (canViewWallets || value !== CatalogPlanOverviewSectionsEnum.wallets) &&
  Object.values(CatalogPlanOverviewSectionsEnum).includes(value as CatalogPlanOverviewSectionsEnum)

type CatalogPlanDetailsOverviewComponentProps = {
  currency: CurrencyEnum | undefined
  metadata?: NonNullable<CatalogPlanMetadataForSectionFragment['metadata']>
  rateCardsCount?: number
  loading?: boolean
  hasError?: boolean
  isRateCardsLocked: boolean
}

export const CatalogPlanDetailsOverview = ({
  currency,
  metadata,
  rateCardsCount,
  loading = false,
  hasError = false,
  isRateCardsLocked,
}: CatalogPlanDetailsOverviewComponentProps): JSX.Element => {
  const { catalogPlanId = '', section } = useParams()
  const navigate = useNavigate()
  const { hasPermissions } = usePermissions()
  const { hasFeatureFlag } = useOrganizationInfos()
  const canViewWallets =
    hasFeatureFlag(FeatureFlagEnum.CatalogWallets) && hasPermissions(['plansView'])
  // Owned here, not in CatalogPlanOverviewSection: navigating to rate-cards unmounts
  // that component, which would unregister the drawer before it opens.
  const { openDrawer: openAppliedRateCardDrawer } = useAppliedRateCardDrawer()

  // A bare `/overview` URL and an unrecognised segment both resolve to the first
  // section, so the pane is never blank.
  const activeSection = isOverviewSection(section, canViewWallets)
    ? section
    : CatalogPlanOverviewSectionsEnum.planOverview

  const { data: walletsCountData, loading: walletsCountLoading } =
    useGetPlanWalletsCountForOverviewNavQuery({
      variables: { planId: catalogPlanId },
      skip: !catalogPlanId || !canViewWallets,
      fetchPolicy: 'no-cache',
      nextFetchPolicy: 'no-cache',
    })

  const canAssignRateCard = hasPermissions(['plansUpdate']) && !isRateCardsLocked && !!currency

  const handleAssignRateCard = (): void => {
    if (!canAssignRateCard || !currency) return

    navigate(
      `${generatePath(CATALOG_PLAN_DETAILS_ROUTE, {
        catalogPlanId,
        tab: CatalogPlanDetailsTabsOptionsEnum.overview,
      })}/${CatalogPlanOverviewSectionsEnum.rateCards}`,
    )
    openAppliedRateCardDrawer({ context: 'plan', planId: catalogPlanId, currency })
  }

  const renderSection = (): ReactNode => {
    if (activeSection === CatalogPlanOverviewSectionsEnum.metadata) {
      return (
        <CatalogPlanMetadataSection
          catalogPlanId={catalogPlanId}
          metadata={metadata}
          hasError={hasError}
        />
      )
    }

    if (activeSection === CatalogPlanOverviewSectionsEnum.rateCards) {
      return (
        <CatalogPlanRateCardsSection
          catalogPlanId={catalogPlanId}
          currency={currency}
          isLocked={isRateCardsLocked}
        />
      )
    }

    if (activeSection === CatalogPlanOverviewSectionsEnum.wallets) {
      return (
        <CatalogPlanWalletsSection
          catalogPlanId={catalogPlanId}
          currency={currency}
          isCodeLocked={isRateCardsLocked}
        />
      )
    }

    return (
      <CatalogPlanOverviewSection
        onAssignRateCard={canAssignRateCard ? handleAssignRateCard : undefined}
      />
    )
  }

  return (
    <div className="flex gap-12">
      <CatalogPlanOverviewNav
        catalogPlanId={catalogPlanId}
        activeSection={activeSection}
        metadataCount={metadata?.length}
        rateCardsCount={rateCardsCount}
        loading={loading}
        wallets={
          canViewWallets
            ? {
                isVisible: true,
                count: walletsCountData?.planWallets.metadata.totalCount,
                loading: walletsCountLoading,
              }
            : { isVisible: false }
        }
      />
      <div className="min-w-0 flex-1">{renderSection()}</div>
    </div>
  )
}
