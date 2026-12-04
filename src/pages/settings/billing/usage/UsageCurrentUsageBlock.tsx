import { Button } from '~/components/designSystem/Button'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Table } from '~/components/designSystem/Table/Table'
import { Typography } from '~/components/designSystem/Typography'
import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import { CurrencyEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { formatBillingUsagePeriod, formatBillingUsageQuantity } from './formatBillingUsage'

import { BillingBlock } from '../common/BillingBlock'
import { BillingEmptyState } from '../common/BillingEmptyState'
import { useBillingCurrentUsage } from '../common/billingQueries'
import { BillingCurrentUsage, BillingUsageLine } from '../common/types'

export const BILLING_USAGE_BLOCK_TEST_ID = 'billing-usage-block'
export const BILLING_USAGE_REFRESH_BUTTON_TEST_ID = 'billing-usage-refresh-button'
export const BILLING_USAGE_EMPTY_STATE_TEST_ID = 'billing-usage-empty-state'
export const BILLING_USAGE_TOTAL_TEST_ID = 'billing-usage-total'
export const BILLING_USAGE_LINES_TEST_ID = 'billing-usage-lines'
export const BILLING_USAGE_LINE_ROW_TEST_ID = 'billing-usage-line-row'

const LOADING_ROW_COUNT = 3

type UsageLineRow = BillingUsageLine & { id: string; currency: CurrencyEnum }

const formatAmount = (amountCents: number, currency: CurrencyEnum): string =>
  intlFormatNumber(deserializeAmount(amountCents, currency), { currency })

type UsageLinesTableProps =
  | { isLoading: true }
  | { isLoading: false; planName: string | null; currency: CurrencyEnum; lines: BillingUsageLine[] }

const UsageLinesTable = (props: UsageLinesTableProps): JSX.Element => {
  const { translate } = useInternationalization()
  // Lines have no id: the endpoint's order is kept, so the index identifies a row.
  const rows: UsageLineRow[] = props.isLoading
    ? []
    : props.lines.map((line, index) => ({
        ...line,
        id: `usage-line-${index}`,
        currency: props.currency,
      }))

  return (
    <div data-test={BILLING_USAGE_LINES_TEST_ID}>
      <Table
        name="billing-usage-lines"
        containerClassName="h-auto shrink-0"
        containerSize={{ default: 0 }}
        rowSize={72}
        isLoading={props.isLoading}
        loadingRowCount={LOADING_ROW_COUNT}
        data={rows}
        rowDataTestId={() => BILLING_USAGE_LINE_ROW_TEST_ID}
        columns={[
          {
            key: 'name',
            title:
              (!props.isLoading && props.planName) || translate('text_1783020794400si0ioidu0m5'),
            maxSpace: true,
            content: ({ name, fromDatetime, toDatetime }) => (
              <div className="flex flex-col">
                <Typography variant="bodyHl" color="grey700" noWrap>
                  {name}
                </Typography>
                <Typography variant="caption" color="grey600" noWrap>
                  {formatBillingUsagePeriod(fromDatetime, toDatetime, translate)}
                </Typography>
              </div>
            ),
          },
          {
            key: 'units',
            title: translate('text_1793977020700qovkg6g58er'),
            textAlign: 'right',
            minWidth: 160,
            content: (line) => (
              <Typography variant="body" color="grey600" noWrap>
                {formatBillingUsageQuantity(line, translate)}
              </Typography>
            ),
          },
          {
            key: 'amountCents',
            title: translate('text_6419c64eace749372fc72b3e'),
            textAlign: 'right',
            minWidth: 136,
            content: ({ amountCents, currency }) => (
              <Typography variant="body" color="grey700" noWrap>
                {formatAmount(amountCents, currency)}
              </Typography>
            ),
          },
        ]}
      />
    </div>
  )
}

const UsageTotal = ({
  amountCents,
  currency,
  fromDatetime,
  toDatetime,
}: Pick<BillingCurrentUsage, 'amountCents' | 'fromDatetime' | 'toDatetime'> & {
  currency: CurrencyEnum
}): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <div
      className="flex min-h-18 items-center justify-between gap-6 px-1 py-3 shadow-b"
      data-test={BILLING_USAGE_TOTAL_TEST_ID}
    >
      <div className="flex min-w-0 flex-col">
        <Typography variant="bodyHl" color="grey700" noWrap>
          {translate('text_17939706328430e4ck8frime')}
        </Typography>
        {!!fromDatetime && !!toDatetime && (
          <Typography variant="caption" color="grey600" noWrap>
            {formatBillingUsagePeriod(fromDatetime, toDatetime, translate)}
          </Typography>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <Typography variant="body" color="grey700" noWrap>
          {formatAmount(amountCents, currency)}
        </Typography>
        <Typography variant="caption" color="grey600" noWrap>
          {translate('text_17964050314541r3eeg9cds7')}
        </Typography>
      </div>
    </div>
  )
}

const UsageLoadingState = (): JSX.Element => (
  <div className="flex flex-col gap-4">
    <div className="flex min-h-18 items-center justify-between gap-6 px-1 py-3 shadow-b">
      <div className="flex flex-col gap-2">
        <Skeleton variant="text" className="w-40" />
        <Skeleton variant="text" className="w-60" />
      </div>
      <Skeleton variant="text" className="w-20" />
    </div>
    <UsageLinesTable isLoading />
  </div>
)

export const UsageCurrentUsageBlock = (): JSX.Element => {
  const { translate } = useInternationalization()
  const usage = useBillingCurrentUsage()

  return (
    <BillingBlock
      title={translate('text_1725983967306cf8dwr2r4u2')}
      action={
        <Button
          variant="inline"
          disabled={usage.status === 'loading'}
          onClick={usage.refetch}
          data-test={BILLING_USAGE_REFRESH_BUTTON_TEST_ID}
        >
          {translate('text_1738748043939zqoqzz350yj')}
        </Button>
      }
      query={usage}
      // The currency is null only without a contract, which also has no line.
      isEmpty={(data) => data.lines.length === 0 || data.currency === null}
      emptyState={
        <BillingEmptyState
          title={translate('text_17964050314547p3r95xz878')}
          subtitle={translate('text_17964050314546nft80sxxqp')}
          data-test={BILLING_USAGE_EMPTY_STATE_TEST_ID}
        />
      }
      loadingState={<UsageLoadingState />}
      data-test={BILLING_USAGE_BLOCK_TEST_ID}
    >
      {({ planName, currency, amountCents, fromDatetime, toDatetime, lines }) => {
        if (!currency) return null

        return (
          <div className="flex flex-col gap-4">
            <UsageTotal
              amountCents={amountCents}
              currency={currency}
              fromDatetime={fromDatetime}
              toDatetime={toDatetime}
            />
            <UsageLinesTable
              isLoading={false}
              planName={planName}
              currency={currency}
              lines={lines}
            />
          </div>
        )
      }}
    </BillingBlock>
  )
}
