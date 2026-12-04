import { generatePath } from 'react-router'

import { Alert } from '~/components/designSystem/Alert'
import { SettingsPaddedContainer } from '~/components/layouts/Settings'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { contractStatusMapping } from '~/core/constants/statusContractMapping'
import { BillingSettingsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { BILLING_SETTINGS_TAB_ROUTE } from '~/core/router'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { PlanPricesBlock } from './PlanPricesBlock'

import { useBillingContract } from '../common/billingQueries'

export const BILLING_PLAN_DETAILS_TEST_ID = 'billing-plan-details'
export const BILLING_PLAN_DETAILS_CONTRACT_ERROR_TEST_ID = 'billing-plan-details-contract-error'
export const BILLING_PLAN_DETAILS_CONTRACT_RETRY_BUTTON_TEST_ID =
  'billing-plan-details-contract-retry-button'

// The header reads the contract and the Prices block reads the plan: each one fails and retries
// on its own.
const PlanDetails = (): JSX.Element => {
  const { translate } = useInternationalization()
  const contract = useBillingContract()
  const contractData = contract.status === 'success' ? contract.data : null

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
          { label: translate('text_63d3a658c6d84a5843032145') },
        ]}
        entity={{
          viewName: contractData?.planName ?? translate('text_63d3a658c6d84a5843032145'),
          viewNameLoading: contract.status === 'loading',
          badges: contractData ? [contractStatusMapping(contractData.status)] : undefined,
        }}
      />

      <SettingsPaddedContainer>
        <div className="flex flex-col gap-12" data-test={BILLING_PLAN_DETAILS_TEST_ID}>
          {contract.status === 'error' && (
            <Alert
              type="danger"
              data-test={BILLING_PLAN_DETAILS_CONTRACT_ERROR_TEST_ID}
              ButtonProps={{
                label: translate('text_63e27c56dfe64b846474efa3'),
                onClick: contract.refetch,
                'data-test': BILLING_PLAN_DETAILS_CONTRACT_RETRY_BUTTON_TEST_ID,
              }}
            >
              {translate('text_1796402696638i0jnwoxrmev')}
            </Alert>
          )}

          <PlanPricesBlock />
        </div>
      </SettingsPaddedContainer>
    </>
  )
}

export default PlanDetails
