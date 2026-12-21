import { SettingsWithTabsPaddedContainer } from '~/components/layouts/Settings'

import { PlanContractBlock } from './PlanContractBlock'
import { PlanInvoicesBlock } from './PlanInvoicesBlock'

export const BILLING_PLAN_TAB_TEST_ID = 'billing-plan-tab'

const PlanTab = (): JSX.Element => (
  <SettingsWithTabsPaddedContainer>
    <div className="flex flex-col gap-12" data-test={BILLING_PLAN_TAB_TEST_ID}>
      <PlanContractBlock />
      <PlanInvoicesBlock />
    </div>
  </SettingsWithTabsPaddedContainer>
)

export default PlanTab
