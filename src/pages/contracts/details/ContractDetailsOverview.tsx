import { gql } from '@apollo/client'
import { ReactNode } from 'react'
import { useParams } from 'react-router'

import { ContractOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { CurrencyEnum, useGetContractAlertsCountForOverviewNavQuery } from '~/generated/graphql'
import { useCurrentUser } from '~/hooks/useCurrentUser'

import { ContractAlertsSection } from './ContractAlertsSection'
import { ContractOverviewNav } from './ContractOverviewNav'
import { ContractOverviewSection } from './ContractOverviewSection'
import { ContractRateCardsSection } from './ContractRateCardsSection'

gql`
  query getContractAlertsCountForOverviewNav($contractId: ID!) {
    contractAlerts(contractId: $contractId, limit: 1) {
      metadata {
        totalCount
      }
    }
  }
`

const isOverviewSection = (value?: string): value is ContractOverviewSectionsEnum =>
  value !== ContractOverviewSectionsEnum.wallets &&
  Object.values(ContractOverviewSectionsEnum).includes(value as ContractOverviewSectionsEnum)

type ContractDetailsOverviewProps = {
  currency: CurrencyEnum | undefined
  rateCardsCount?: number
  loading?: boolean
  isRateCardsLocked: boolean
  isAlertsReadOnly: boolean
}

export const ContractDetailsOverview = ({
  currency,
  rateCardsCount,
  loading = false,
  isRateCardsLocked,
  isAlertsReadOnly,
}: ContractDetailsOverviewProps): JSX.Element => {
  const { id = '', section } = useParams()
  const { isPremium } = useCurrentUser()
  const activeSection = isOverviewSection(section)
    ? section
    : ContractOverviewSectionsEnum.contractOverview

  const { data: alertsCountData, loading: alertsCountLoading } =
    useGetContractAlertsCountForOverviewNavQuery({
      variables: { contractId: id },
      skip: !id || !isPremium,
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
      />
      <div className="min-w-0 flex-1">{renderSection()}</div>
    </div>
  )
}
