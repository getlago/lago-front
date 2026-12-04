import { SettingsWithTabsPaddedContainer } from '~/components/layouts/Settings'

import { UsageCreditsBlock } from './UsageCreditsBlock'
import { UsageCurrentUsageBlock } from './UsageCurrentUsageBlock'
import { UsageDetailsBlock } from './UsageDetailsBlock'

export const BILLING_USAGE_TAB_TEST_ID = 'billing-usage-tab'

const UsageTab = (): JSX.Element => (
  <SettingsWithTabsPaddedContainer>
    <div className="flex flex-col gap-12" data-test={BILLING_USAGE_TAB_TEST_ID}>
      <UsageCreditsBlock />
      <UsageCurrentUsageBlock />
      <UsageDetailsBlock />
    </div>
  </SettingsWithTabsPaddedContainer>
)

export default UsageTab
