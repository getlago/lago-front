import { generatePath } from 'react-router'

import { VerticalMenu } from '~/components/designSystem/VerticalMenu'
import { FeatureDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { FEATURE_DETAILS_ROUTE } from '~/core/router'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const FEATURE_OVERVIEW_NAV_TEST_ID = 'feature-overview-nav'

type FeatureOverviewNavProps = {
  featureId: string
}

export const FeatureOverviewNav = ({ featureId }: FeatureOverviewNavProps): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <nav
      className="flex w-58 flex-shrink-0 flex-col gap-1"
      data-test={FEATURE_OVERVIEW_NAV_TEST_ID}
    >
      <VerticalMenu
        tabs={[
          {
            link: generatePath(FEATURE_DETAILS_ROUTE, {
              featureId,
              tab: FeatureDetailsTabsOptionsEnum.overview,
            }),
            title: translate('text_1796839469591y16w5lqkbso'),
            icon: 'file',
            active: true,
            canBeClickedOnActive: true,
          },
        ]}
      />
    </nav>
  )
}
