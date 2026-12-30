import { IconName } from '~/components/designSystem/Icon'
import { Typography } from '~/components/designSystem/Typography'
import { VerticalMenu } from '~/components/designSystem/VerticalMenu'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { WalletOwner } from './types'

export const WALLET_OVERVIEW_NAV_TEST_ID = 'wallet-overview-nav'

type WalletOverviewNavItem = {
  section: WalletOverviewSectionsEnum
  icon: IconName
  labelKey: string
  count?: number
}

type WalletOverviewNavProps = {
  owner: WalletOwner
  activeSection: WalletOverviewSectionsEnum
  metadataCount: number
  creditAllocationsCount: number | undefined
  walletAlertsCount: number | undefined
  getSectionPath: (section: WalletOverviewSectionsEnum) => string
}

export const WalletOverviewNav = ({
  owner,
  activeSection,
  metadataCount,
  creditAllocationsCount,
  walletAlertsCount,
  getSectionPath,
}: WalletOverviewNavProps): JSX.Element => {
  const { translate } = useInternationalization()

  const transactionsItems: WalletOverviewNavItem[] =
    owner === 'contract'
      ? [
          {
            section: WalletOverviewSectionsEnum.walletTransactions,
            icon: 'arrow-left-right',
            labelKey: 'text_179846354177792d3fszun8h',
          },
        ]
      : []

  const items: WalletOverviewNavItem[] = [
    {
      section: WalletOverviewSectionsEnum.walletOverview,
      icon: 'file',
      labelKey: 'text_17980240029559cyropnjlqn',
    },
    ...transactionsItems,
    {
      section: WalletOverviewSectionsEnum.metadata,
      icon: 'brackets',
      labelKey: 'text_63fcc3218d35b9377840f59b',
      count: metadataCount,
    },
    {
      section: WalletOverviewSectionsEnum.creditAllocation,
      icon: 'wallet',
      labelKey: 'text_1798463553729tjnerq3xr5i',
      count: creditAllocationsCount,
    },
    {
      section: WalletOverviewSectionsEnum.walletAlerts,
      icon: 'bell',
      labelKey: 'text_1773051593208etigz7rxlhp',
      count: walletAlertsCount,
    },
  ]

  return (
    <nav className="flex w-58 flex-shrink-0 flex-col gap-1" data-test={WALLET_OVERVIEW_NAV_TEST_ID}>
      <VerticalMenu
        tabs={items.map((item) => ({
          link: getSectionPath(item.section),
          title: translate(item.labelKey),
          icon: item.icon,
          active: item.section === activeSection,
          canBeClickedOnActive: true,
          extraComponent:
            item.count === undefined ? undefined : (
              <Typography variant="caption" color="inherit" noWrap>
                {item.count}
              </Typography>
            ),
        }))}
      />
    </nav>
  )
}
