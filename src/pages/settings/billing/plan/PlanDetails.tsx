import { generatePath } from 'react-router'

import { SettingsPaddedContainer } from '~/components/layouts/Settings'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { BillingSettingsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { BILLING_SETTINGS_TAB_ROUTE } from '~/core/router'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const BILLING_PLAN_DETAILS_TEST_ID = 'billing-plan-details'

const PlanDetails = (): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <>
      <MainHeader.Configure
        breadcrumb={[
          {
            label: translate('text_1796402696638wkonk7z06r7'),
            path: generatePath(BILLING_SETTINGS_TAB_ROUTE, {
              tab: BillingSettingsTabsOptionsEnum.plan,
            }),
          },
        ]}
        entity={{ viewName: translate('text_63d3a658c6d84a5843032145') }}
      />

      <SettingsPaddedContainer>
        <div data-test={BILLING_PLAN_DETAILS_TEST_ID} />
      </SettingsPaddedContainer>
    </>
  )
}

export default PlanDetails
