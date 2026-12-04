import { Button } from '~/components/designSystem/Button'
import { Status, StatusProps, StatusType } from '~/components/designSystem/Status'
import { Table } from '~/components/designSystem/Table/Table'
import { Typography } from '~/components/designSystem/Typography'
import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { BillingBlock } from '../common/BillingBlock'
import { BillingEmptyState } from '../common/BillingEmptyState'
import { useBillingWallets } from '../common/billingQueries'
import { BillingWallet } from '../common/types'

export const BILLING_CREDITS_BLOCK_TEST_ID = 'billing-credits-block'
export const BILLING_CREDITS_REFRESH_BUTTON_TEST_ID = 'billing-credits-refresh-button'
export const BILLING_CREDITS_EMPTY_STATE_TEST_ID = 'billing-credits-empty-state'
export const BILLING_CREDITS_WALLET_ROW_TEST_ID = 'billing-credits-wallet-row'
export const BILLING_CREDITS_WALLET_STATUS_TEST_ID = 'billing-credits-wallet-status'

const LOADING_ROW_COUNT = 2

const WALLET_STATUS: Record<BillingWallet['status'], StatusProps> = {
  active: { type: StatusType.success, label: 'active' },
  terminated: { type: StatusType.danger, label: 'terminated' },
}

type WalletRow = BillingWallet & { id: string }

const WalletsTable = ({
  wallets,
  isLoading = false,
}: {
  wallets: BillingWallet[]
  isLoading?: boolean
}): JSX.Element => {
  const { translate } = useInternationalization()
  // Wallets have no id: the endpoint's order is kept, so the index identifies a row.
  const rows: WalletRow[] = wallets.map((wallet, index) => ({ ...wallet, id: `wallet-${index}` }))

  return (
    <Table
      name="billing-credits"
      containerClassName="h-auto shrink-0"
      containerSize={{ default: 0 }}
      isLoading={isLoading}
      loadingRowCount={LOADING_ROW_COUNT}
      data={rows}
      rowDataTestId={() => BILLING_CREDITS_WALLET_ROW_TEST_ID}
      columns={[
        {
          key: 'status',
          title: translate('text_63ac86d797f728a87b2f9fa7'),
          minWidth: 104,
          content: ({ status }) => (
            <Status {...WALLET_STATUS[status]} data-test={BILLING_CREDITS_WALLET_STATUS_TEST_ID} />
          ),
        },
        {
          key: 'name',
          title: translate('text_1772536695408sddzumtfq2t'),
          maxSpace: true,
          content: ({ name }) => (
            <Typography variant="bodyHl" color="grey700" noWrap>
              {name}
            </Typography>
          ),
        },
        {
          key: 'balanceCents',
          title: translate('text_1796405031454ehccld1scxj'),
          textAlign: 'right',
          minWidth: 200,
          content: ({ balanceCents, currency }) => (
            <Typography variant="body" color="grey700" noWrap>
              {intlFormatNumber(deserializeAmount(balanceCents, currency), { currency })}
            </Typography>
          ),
        },
      ]}
    />
  )
}

export const UsageCreditsBlock = (): JSX.Element => {
  const { translate } = useInternationalization()
  const wallets = useBillingWallets()

  return (
    <BillingBlock
      title={translate('text_6391f05df4bf96d81f3660a7')}
      action={
        <Button
          variant="inline"
          disabled={wallets.status === 'loading'}
          onClick={wallets.refetch}
          data-test={BILLING_CREDITS_REFRESH_BUTTON_TEST_ID}
        >
          {translate('text_1738748043939zqoqzz350yj')}
        </Button>
      }
      query={wallets}
      isEmpty={(data) => data.length === 0}
      emptyState={
        <BillingEmptyState
          title={translate('text_17964050314546srt951vlm3')}
          subtitle={translate('text_17964050314548b8pakjnihz')}
          data-test={BILLING_CREDITS_EMPTY_STATE_TEST_ID}
        />
      }
      loadingState={<WalletsTable wallets={[]} isLoading />}
      data-test={BILLING_CREDITS_BLOCK_TEST_ID}
    >
      {(data) => <WalletsTable wallets={data} />}
    </BillingBlock>
  )
}
