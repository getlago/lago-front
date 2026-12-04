import { SettingsWithTabsPaddedContainer } from '~/components/layouts/Settings'

export const BILLING_USAGE_TAB_TEST_ID = 'billing-usage-tab'

const UsageTab = (): JSX.Element => (
  <SettingsWithTabsPaddedContainer>
    <div data-test={BILLING_USAGE_TAB_TEST_ID} />
  </SettingsWithTabsPaddedContainer>
)

export default UsageTab
