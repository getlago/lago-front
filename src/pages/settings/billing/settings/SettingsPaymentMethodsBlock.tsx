import { ReactNode } from 'react'

import { Alert } from '~/components/designSystem/Alert'
import { Button } from '~/components/designSystem/Button'
import { Icon } from '~/components/designSystem/Icon'
import { Table } from '~/components/designSystem/Table/Table'
import { PaymentMethodDetails } from '~/components/paymentMethodSelection/PaymentMethodDetails'
import { BillingReturnIntent } from '~/core/utils/billingReturnIntent'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { useAddBillingPaymentMethod } from './useAddBillingPaymentMethod'

import { getBillingPaymentMethods } from '../common/billingApi'
import { BillingBlock } from '../common/BillingBlock'
import { BillingEmptyState } from '../common/BillingEmptyState'
import { useBillingPaymentMethods } from '../common/billingQueries'
import { BillingPaymentMethod } from '../common/types'
import { useBillingReturn } from '../common/useBillingReturn'
import { useBillingReturnPoll } from '../common/useBillingReturnPoll'

export const BILLING_PAYMENT_METHODS_BLOCK_TEST_ID = 'billing-payment-methods-block'
export const BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID = 'billing-payment-methods-add-button'
export const BILLING_PAYMENT_METHODS_EMPTY_STATE_TEST_ID = 'billing-payment-methods-empty-state'
export const BILLING_PAYMENT_METHOD_ROW_TEST_ID = 'billing-payment-method-row'
export const BILLING_PAYMENT_METHOD_DEFAULT_BADGE_TEST_ID = 'billing-payment-method-default-badge'
export const BILLING_CARD_BEING_ADDED_TEST_ID = 'billing-card-being-added'
export const BILLING_CARD_STILL_CONFIRMING_TEST_ID = 'billing-card-still-confirming'

type CardReturn = Extract<BillingReturnIntent, { kind: 'addCard' }>

const hasNewCard = async (
  organizationId: string,
  { paymentMethodIds }: CardReturn,
): Promise<boolean> => {
  const paymentMethods = await getBillingPaymentMethods(organizationId)

  return paymentMethods.some(({ lago_id: lagoId }) => !paymentMethodIds.includes(lagoId))
}

type PaymentMethodRow = BillingPaymentMethod & { id: string }

const PaymentMethodsTable = ({
  paymentMethods,
}: {
  paymentMethods: BillingPaymentMethod[]
}): JSX.Element => {
  const { translate } = useInternationalization()
  const rows: PaymentMethodRow[] = paymentMethods.map((method) => ({
    ...method,
    id: method.lago_id,
  }))

  return (
    <Table
      name="billing-payment-methods"
      containerClassName="h-auto shrink-0"
      containerSize={{ default: 0 }}
      rowSize={72}
      data={rows}
      rowDataTestId={() => BILLING_PAYMENT_METHOD_ROW_TEST_ID}
      columns={[
        {
          key: 'lago_id',
          title: translate('text_17440371192353kif37ol194'),
          maxSpace: true,
          // lago-api's `V2::PaymentMethodSerializer` sends a type with any stored card detail, so an
          // untyped method is a card saved without details: it still reads "Card", Default badge kept.
          content: ({
            is_default: isDefault,
            type,
            brand,
            last4,
            expiration_month: expirationMonth,
            expiration_year: expirationYear,
          }): JSX.Element => (
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-grey-100">
                <Icon name="coin-dollar" color="dark" />
              </div>
              <PaymentMethodDetails
                details={{ type: type || 'card', brand, last4, expirationMonth, expirationYear }}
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
  const cardReturn = useBillingReturn('addCard')
  const cardPoll = useBillingReturnPoll(cardReturn, hasNewCard, paymentMethods.refetch)

  // Only a settled read: during a refetch the listed cards can predate one that just arrived.
  const listedPaymentMethodIds =
    paymentMethods.status === 'success'
      ? paymentMethods.data.map(({ lago_id: lagoId }) => lagoId)
      : null

  const renderCardReturn = (): ReactNode => {
    if (cardPoll === 'polling') {
      return (
        <Alert type="info" data-test={BILLING_CARD_BEING_ADDED_TEST_ID}>
          {translate('text_17966652237026af0gi570y4')}
        </Alert>
      )
    }

    if (cardPoll === 'timedOut') {
      return (
        <Alert type="info" data-test={BILLING_CARD_STILL_CONFIRMING_TEST_ID}>
          {translate('text_1796665223702l9u5pxy895c')}
        </Alert>
      )
    }

    return null
  }

  return (
    <BillingBlock
      title={translate('text_64aeb7b998c4322918c84204')}
      description={translate('text_1796405859947g8owda6pbdr')}
      action={
        <Button
          variant="inline"
          loading={isOpeningCheckout}
          onClick={() => addPaymentMethod(listedPaymentMethodIds)}
          data-test={BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID}
        >
          {translate('text_1761914802986ww4ima0w9w9')}
        </Button>
      }
      toolbar={renderCardReturn()}
      query={paymentMethods}
      empty={{
        isEmpty: (data) => data.length === 0,
        state: (
          <BillingEmptyState
            title={translate('text_17624373282988xkhppid3at')}
            subtitle={translate('text_1796405859947qcbdqp2pdbf')}
            data-test={BILLING_PAYMENT_METHODS_EMPTY_STATE_TEST_ID}
          />
        ),
      }}
      data-test={BILLING_PAYMENT_METHODS_BLOCK_TEST_ID}
    >
      {(data) => <PaymentMethodsTable paymentMethods={data} />}
    </BillingBlock>
  )
}
