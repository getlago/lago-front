import { BillingGate } from './common/BillingGate'
import PlanDetails from './plan/PlanDetails'

const BillingPlanDetails = (): JSX.Element => (
  <BillingGate>
    <PlanDetails />
  </BillingGate>
)

export default BillingPlanDetails
