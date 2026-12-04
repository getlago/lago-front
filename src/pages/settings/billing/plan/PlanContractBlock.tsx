import { Status } from '~/components/designSystem/Status'
import { Table } from '~/components/designSystem/Table/Table'
import { Typography } from '~/components/designSystem/Typography'
import { contractStatusMapping } from '~/core/constants/statusContractMapping'
import { BILLING_PLAN_DETAILS_ROUTE } from '~/core/router'
import { intlFormatDateTime } from '~/core/timezone/utils'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { BillingBlock } from '../common/BillingBlock'
import { BillingEmptyState } from '../common/BillingEmptyState'
import { useBillingContract } from '../common/billingQueries'
import { BillingContract } from '../common/types'

export const BILLING_PLAN_CONTRACT_BLOCK_TEST_ID = 'billing-plan-contract-block'
export const BILLING_PLAN_CONTRACT_EMPTY_STATE_TEST_ID = 'billing-plan-contract-empty-state'
export const BILLING_PLAN_CONTRACT_STATUS_TEST_ID = 'billing-plan-contract-status'
export const BILLING_PLAN_CONTRACT_ROW_TEST_ID = 'billing-plan-contract-row'
export const BILLING_PLAN_VIEW_DETAILS_ACTION_TEST_ID = 'billing-plan-view-details-action'

type ContractRow = BillingContract & { id: string }

const ContractTable = ({
  contracts,
  isLoading = false,
}: {
  contracts: ContractRow[]
  isLoading?: boolean
}): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <Table
      name="billing-plan-contract"
      containerClassName="h-auto shrink-0"
      containerSize={{ default: 0 }}
      isLoading={isLoading}
      loadingRowCount={1}
      data={contracts}
      rowDataTestId={() => BILLING_PLAN_CONTRACT_ROW_TEST_ID}
      columns={[
        {
          key: 'status',
          title: translate('text_63ac86d797f728a87b2f9fa7'),
          minWidth: 104,
          content: ({ status }) => (
            <Status
              {...contractStatusMapping(status)}
              data-test={BILLING_PLAN_CONTRACT_STATUS_TEST_ID}
            />
          ),
        },
        {
          key: 'planName',
          title: translate('text_6419c64eace749372fc72b0f'),
          maxSpace: true,
          content: ({ planName }) => (
            <Typography variant="bodyHl" color="grey700" noWrap>
              {planName}
            </Typography>
          ),
        },
        {
          key: 'startedAt',
          title: translate('text_65201c5a175a4b0238abf29e'),
          textAlign: 'right',
          minWidth: 136,
          content: ({ startedAt }) => (
            <Typography variant="body" color="grey600" noWrap>
              {intlFormatDateTime(startedAt).date}
            </Typography>
          ),
        },
        {
          key: 'endedAt',
          title: translate('text_65201c5a175a4b0238abf2a0'),
          textAlign: 'right',
          minWidth: 136,
          content: ({ endedAt }) => (
            <Typography variant="body" color="grey600" noWrap>
              {endedAt ? intlFormatDateTime(endedAt).date : ''}
            </Typography>
          ),
        },
      ]}
      actionColumn={() => [
        {
          title: translate('text_1796403912388thul0un01xy'),
          startIcon: 'eye',
          link: () => BILLING_PLAN_DETAILS_ROUTE,
          dataTest: BILLING_PLAN_VIEW_DETAILS_ACTION_TEST_ID,
        },
      ]}
    />
  )
}

export const PlanContractBlock = (): JSX.Element => {
  const { translate } = useInternationalization()
  const contract = useBillingContract()

  return (
    <BillingBlock
      title={translate('text_63d3a658c6d84a5843032145')}
      query={contract}
      isEmpty={(data) => data === null}
      emptyState={
        <BillingEmptyState
          title={translate('text_1796403912388krpp6yc07yd')}
          subtitle={translate('text_1796403912388fzgmc43syay')}
          data-test={BILLING_PLAN_CONTRACT_EMPTY_STATE_TEST_ID}
        />
      }
      loadingState={<ContractTable contracts={[]} isLoading />}
      data-test={BILLING_PLAN_CONTRACT_BLOCK_TEST_ID}
    >
      {(data) => <ContractTable contracts={data ? [{ id: 'contract', ...data }] : []} />}
    </BillingBlock>
  )
}
