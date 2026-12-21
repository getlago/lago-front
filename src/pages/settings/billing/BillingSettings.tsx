import { useMemo } from 'react'
import { generatePath } from 'react-router'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderTab } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import { BillingSettingsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { BILLING_SETTINGS_TAB_ROUTE } from '~/core/router'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { BillingGate } from './common/BillingGate'
import PlanTab from './plan/PlanTab'
import SettingsTab from './settings/SettingsTab'
import UsageTab from './usage/UsageTab'

const tabLink = (tab: BillingSettingsTabsOptionsEnum): string =>
  generatePath(BILLING_SETTINGS_TAB_ROUTE, { tab })

const BillingSettingsTabs = (): JSX.Element => {
  const { translate } = useInternationalization()

  const tabs = useMemo<MainHeaderTab[]>(
    () => [
      {
        title: translate('text_63d3a658c6d84a5843032145'),
        link: tabLink(BillingSettingsTabsOptionsEnum.plan),
        content: <PlanTab />,
      },
      {
        title: translate('text_1725983967306cf8dwr2r4u2'),
        link: tabLink(BillingSettingsTabsOptionsEnum.usage),
        content: <UsageTab />,
      },
      {
        title: translate('text_62728ff857d47b013204c726'),
        link: tabLink(BillingSettingsTabsOptionsEnum.settings),
        content: <SettingsTab />,
      },
    ],
    [translate],
  )

  const tabContent = useMainHeaderTabContent()

  return (
    <>
      <MainHeader.Configure
        entity={{
          viewName: translate('text_1796402696638wkonk7z06r7'),
          metadata: translate('text_1796402696638bsnv4k0b7r0'),
        }}
        tabs={tabs}
      />

      <>{tabContent}</>
    </>
  )
}

const BillingSettings = (): JSX.Element => (
  <BillingGate>
    <BillingSettingsTabs />
  </BillingGate>
)

export default BillingSettings
