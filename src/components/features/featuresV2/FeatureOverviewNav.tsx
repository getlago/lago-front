import { generatePath } from 'react-router'

import { IconName } from '~/components/designSystem/Icon'
import { VerticalMenu } from '~/components/designSystem/VerticalMenu'
import {
  FeatureDetailsTabsOptionsEnum,
  FeatureOverviewSectionsEnum,
} from '~/core/constants/tabsOptions'
import { FEATURE_DETAILS_ROUTE } from '~/core/router'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const FEATURE_OVERVIEW_NAV_TEST_ID = 'feature-overview-nav'

type FeatureOverviewNavItem = {
  section: FeatureOverviewSectionsEnum
  icon: IconName
  labelKey: string
}

type FeatureOverviewNavProps = {
  featureId: string
  activeSection: FeatureOverviewSectionsEnum
}

export const FeatureOverviewNav = ({
  featureId,
  activeSection,
}: FeatureOverviewNavProps): JSX.Element => {
  const { translate } = useInternationalization()

  const overviewPath = generatePath(FEATURE_DETAILS_ROUTE, {
    featureId,
    tab: FeatureDetailsTabsOptionsEnum.overview,
  })

  const items: FeatureOverviewNavItem[] = [
    {
      section: FeatureOverviewSectionsEnum.featureOverview,
      icon: 'file',
      labelKey: 'text_1796839469591y16w5lqkbso',
    },
  ]

  return (
    <nav
      className="flex w-58 flex-shrink-0 flex-col gap-1"
      data-test={FEATURE_OVERVIEW_NAV_TEST_ID}
    >
      <VerticalMenu
        tabs={items.map((item) => ({
          link: overviewPath,
          title: translate(item.labelKey),
          icon: item.icon,
          active: item.section === activeSection,
          canBeClickedOnActive: true,
        }))}
      />
    </nav>
  )
}
