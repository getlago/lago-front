import { SettingsWithTabsPaddedContainer } from '~/components/layouts/Settings'

export const BILLING_PLAN_TAB_TEST_ID = 'billing-plan-tab'

const PlanTab = (): JSX.Element => (
  <SettingsWithTabsPaddedContainer>
    <div data-test={BILLING_PLAN_TAB_TEST_ID} />
  </SettingsWithTabsPaddedContainer>
)

export default PlanTab
