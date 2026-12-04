import { Button } from '~/components/designSystem/Button'
import { Icon } from '~/components/designSystem/Icon'
import { Table } from '~/components/designSystem/Table/Table'
import { PaymentMethodDetails } from '~/components/paymentMethodSelection/PaymentMethodDetails'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { useAddBillingPaymentMethod } from './useAddBillingPaymentMethod'

import { BillingBlock } from '../common/BillingBlock'
import { BillingEmptyState } from '../common/BillingEmptyState'
import { useBillingPaymentMethods } from '../common/billingQueries'
import { BillingPaymentMethod } from '../common/types'

export const BILLING_PAYMENT_METHODS_BLOCK_TEST_ID = 'billing-payment-methods-block'
export const BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID = 'billing-payment-methods-add-button'
export const BILLING_PAYMENT_METHODS_EMPTY_STATE_TEST_ID = 'billing-payment-methods-empty-state'
export const BILLING_PAYMENT_METHOD_ROW_TEST_ID = 'billing-payment-method-row'
export const BILLING_PAYMENT_METHOD_DEFAULT_BADGE_TEST_ID = 'billing-payment-method-default-badge'

const LOADING_ROW_COUNT = 2

// billing-accounts lists cards without their details yet: the type alone reads "Card".
const CARD_DETAILS = { type: 'card' }

type PaymentMethodRow = BillingPaymentMethod & { id: string }

const PaymentMethodsTable = ({
  paymentMethods,
  isLoading = false,
}: {
  paymentMethods: BillingPaymentMethod[]
  isLoading?: boolean
}): JSX.Element => {
  const { translate } = useInternationalization()
  const rows: PaymentMethodRow[] = paymentMethods.map((method) => ({
    ...method,
    id: method.lagoId,
  }))

  return (
    <Table
      name="billing-payment-methods"
      containerClassName="h-auto shrink-0"
      containerSize={{ default: 0 }}
      rowSize={72}
      isLoading={isLoading}
      loadingRowCount={LOADING_ROW_COUNT}
      data={rows}
      rowDataTestId={() => BILLING_PAYMENT_METHOD_ROW_TEST_ID}
      columns={[
        {
          key: 'lagoId',
          title: translate('text_17440371192353kif37ol194'),
          maxSpace: true,
          content: ({ isDefault }) => (
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-grey-100">
                <Icon name="coin-dollar" color="dark" />
              </div>
              <PaymentMethodDetails
                details={CARD_DETAILS}
                isDefault={isDefault}
                data-test={BILLING_PAYMENT_METHOD_DEFAULT_BADGE_TEST_ID}
              />
            </div>
          ),
        },
      ]}
    />
  )
}

export const SettingsPaymentMethodsBlock = (): JSX.Element => {
  const { translate } = useInternationalization()
  const paymentMethods = useBillingPaymentMethods()
  const { isOpeningCheckout, addPaymentMethod } = useAddBillingPaymentMethod()

  return (
    <BillingBlock
      title={translate('text_64aeb7b998c4322918c84204')}
      description={translate('text_1796405859947g8owda6pbdr')}
      action={
        <Button
          variant="inline"
          loading={isOpeningCheckout}
          onClick={addPaymentMethod}
          data-test={BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID}
        >
          {translate('text_1761914802986ww4ima0w9w9')}
        </Button>
      }
      query={paymentMethods}
      isEmpty={(data) => data.length === 0}
      emptyState={
        <BillingEmptyState
          title={translate('text_17624373282988xkhppid3at')}
          subtitle={translate('text_1796405859947qcbdqp2pdbf')}
          data-test={BILLING_PAYMENT_METHODS_EMPTY_STATE_TEST_ID}
        />
      }
      loadingState={<PaymentMethodsTable paymentMethods={[]} isLoading />}
      data-test={BILLING_PAYMENT_METHODS_BLOCK_TEST_ID}
    >
      {(data) => <PaymentMethodsTable paymentMethods={data} />}
    </BillingBlock>
  )
}
