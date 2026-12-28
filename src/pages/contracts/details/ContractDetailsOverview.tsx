import { gql } from '@apollo/client'
import { ReactNode } from 'react'
import { useParams } from 'react-router'

import { ContractOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import {
  CurrencyEnum,
  FeatureFlagEnum,
  useGetContractAlertsCountForOverviewNavQuery,
  useGetContractWalletsCountForOverviewNavQuery,
} from '~/generated/graphql'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'

import { ContractAlertsSection } from './ContractAlertsSection'
import { ContractOverviewNav } from './ContractOverviewNav'
import { ContractOverviewSection } from './ContractOverviewSection'
import { ContractRateCardsSection } from './ContractRateCardsSection'
import { ContractWalletsSection } from './ContractWalletsSection'

gql`
  query getContractAlertsCountForOverviewNav($contractId: ID!) {
    contractAlerts(contractId: $contractId, limit: 1) {
      metadata {
        totalCount
      }
    }
  }

  query getContractWalletsCountForOverviewNav($contractId: ID!) {
    contractWallets(contractId: $contractId, limit: 1) {
      metadata {
        totalCount
      }
    }
  }
`

const isOverviewSection = (
  value: string | undefined,
  canViewWallets: boolean,
): value is ContractOverviewSectionsEnum =>
  (canViewWallets || value !== ContractOverviewSectionsEnum.wallets) &&
  Object.values(ContractOverviewSectionsEnum).includes(value as ContractOverviewSectionsEnum)

type ContractDetailsOverviewProps = {
  currency: CurrencyEnum | undefined
  rateCardsCount?: number
  loading?: boolean
  isRateCardsLocked: boolean
  isAlertsReadOnly: boolean
  isWalletTopUpOpen: boolean
}

export const ContractDetailsOverview = ({
  currency,
  rateCardsCount,
  loading = false,
  isRateCardsLocked,
  isAlertsReadOnly,
  isWalletTopUpOpen,
}: ContractDetailsOverviewProps): JSX.Element => {
  const { id = '', section } = useParams()
  const { isPremium } = useCurrentUser()
  const { hasPermissions } = usePermissions()
  const { hasFeatureFlag } = useOrganizationInfos()
  const canViewWallets =
    hasFeatureFlag(FeatureFlagEnum.CatalogWallets) && hasPermissions(['contractsView'])
  const activeSection = isOverviewSection(section, canViewWallets)
    ? section
    : ContractOverviewSectionsEnum.contractOverview

  const { data: alertsCountData, loading: alertsCountLoading } =
    useGetContractAlertsCountForOverviewNavQuery({
      variables: { contractId: id },
      skip: !id || !isPremium,
      fetchPolicy: 'no-cache',
      nextFetchPolicy: 'no-cache',
    })

  const { data: walletsCountData, loading: walletsCountLoading } =
    useGetContractWalletsCountForOverviewNavQuery({
      variables: { contractId: id },
      skip: !id || !canViewWallets,
      fetchPolicy: 'no-cache',
      nextFetchPolicy: 'no-cache',
    })

  const renderSection = (): ReactNode => {
    if (activeSection === ContractOverviewSectionsEnum.rateCards) {
      return (
        <ContractRateCardsSection
          contractId={id}
          currency={currency}
          isLocked={isRateCardsLocked}
        />
      )
    }

    if (activeSection === ContractOverviewSectionsEnum.wallets) {
      return (
        <ContractWalletsSection
          contractId={id}
          currency={currency}
          isReadOnly={isAlertsReadOnly}
          isTopUpOpen={isWalletTopUpOpen}
        />
      )
    }

    if (activeSection === ContractOverviewSectionsEnum.alerts) {
      return (
        <ContractAlertsSection contractId={id} currency={currency} isReadOnly={isAlertsReadOnly} />
      )
    }

    return <ContractOverviewSection />
  }

  return (
    <div className="flex gap-12">
      <ContractOverviewNav
        contractId={id}
        activeSection={activeSection}
        rateCardsCount={rateCardsCount}
        loading={loading}
        alertsCount={alertsCountData?.contractAlerts?.metadata.totalCount}
        alertsCountLoading={alertsCountLoading}
        wallets={
          canViewWallets
            ? {
                isVisible: true,
                count: walletsCountData?.contractWallets.metadata.totalCount,
                loading: walletsCountLoading,
              }
            : { isVisible: false }
        }
      />
      <div className="min-w-0 flex-1">{renderSection()}</div>
    </div>
  )
}
