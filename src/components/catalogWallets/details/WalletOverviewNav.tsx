import { IconName } from '~/components/designSystem/Icon'
import { Typography } from '~/components/designSystem/Typography'
import { VerticalMenu } from '~/components/designSystem/VerticalMenu'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const WALLET_OVERVIEW_NAV_TEST_ID = 'wallet-overview-nav'

type WalletOverviewNavItem = {
  section: WalletOverviewSectionsEnum
  icon: IconName
  labelKey: string
  count?: number
}

type WalletOverviewNavProps = {
  activeSection: WalletOverviewSectionsEnum
  metadataCount: number
  getSectionPath: (section: WalletOverviewSectionsEnum) => string
}

export const WalletOverviewNav = ({
  activeSection,
  metadataCount,
  getSectionPath,
}: WalletOverviewNavProps): JSX.Element => {
  const { translate } = useInternationalization()

  const items: WalletOverviewNavItem[] = [
    {
      section: WalletOverviewSectionsEnum.walletOverview,
      icon: 'file',
      labelKey: 'text_17980240029559cyropnjlqn',
    },
    {
      section: WalletOverviewSectionsEnum.metadata,
      icon: 'brackets',
      labelKey: 'text_63fcc3218d35b9377840f59b',
      count: metadataCount,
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
