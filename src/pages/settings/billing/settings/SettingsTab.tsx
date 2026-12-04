import { SettingsWithTabsPaddedContainer } from '~/components/layouts/Settings'

import { SettingsBillingInformationBlock } from './SettingsBillingInformationBlock'
import { SettingsPaymentMethodsBlock } from './SettingsPaymentMethodsBlock'

export const BILLING_SETTINGS_TAB_TEST_ID = 'billing-settings-tab'

const SettingsTab = (): JSX.Element => (
  <SettingsWithTabsPaddedContainer>
    <div className="flex flex-col gap-12" data-test={BILLING_SETTINGS_TAB_TEST_ID}>
      <SettingsPaymentMethodsBlock />
      <SettingsBillingInformationBlock />
    </div>
  </SettingsWithTabsPaddedContainer>
)

export default SettingsTab
