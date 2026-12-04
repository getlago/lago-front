import { SettingsWithTabsPaddedContainer } from '~/components/layouts/Settings'

export const BILLING_SETTINGS_TAB_TEST_ID = 'billing-settings-tab'

const SettingsTab = (): JSX.Element => (
  <SettingsWithTabsPaddedContainer>
    <div data-test={BILLING_SETTINGS_TAB_TEST_ID} />
  </SettingsWithTabsPaddedContainer>
)

export default SettingsTab
