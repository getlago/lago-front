import { gql } from '@apollo/client'
import { ReactNode, useState } from 'react'

import { Button } from '~/components/designSystem/Button'
import { ButtonLink } from '~/components/designSystem/ButtonLink'
import { Status } from '~/components/designSystem/Status'
import { Typography } from '~/components/designSystem/Typography'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailRow, GRID } from '~/components/wallets/WalletDetailsDrawer'
import { payablePaymentStatusMapping } from '~/core/constants/statusInvoiceMapping'
import { getProviderPaymentUrl } from '~/core/utils/getProviderPaymentUrl'
import { ContractWalletTransactionForPaymentsFragment } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { tw } from '~/styles/utils'

import { COLLAPSED_ITEMS_COUNT, formatCreditAmount } from './utils'

gql`
  fragment ContractWalletTransactionForPayments on ContractWalletTransaction {
    id
    currency
    purchaseAmountCents
    invoice {
      id
      payments {
        id
        providerPaymentId
        paymentProviderType
        payablePaymentStatus
        paymentProvider {
          ... on WhopProvider {
            id
            accountId
            sandbox
          }
        }
      }
    }
  }
`

export const TRANSACTION_PAYMENT_ITEM_TEST_ID = 'contract-wallet-transaction-payment-item'
export const TRANSACTION_PAYMENTS_EMPTY_TEST_ID = 'contract-wallet-transaction-payments-empty'
export const TRANSACTION_PAYMENTS_SEE_ALL_TEST_ID = 'contract-wallet-transaction-payments-see-all'

type ContractWalletTransactionPaymentsProps = {
  transaction: ContractWalletTransactionForPaymentsFragment
}

export const ContractWalletTransactionPayments = ({
  transaction,
}: ContractWalletTransactionPaymentsProps): JSX.Element => {
  const { translate } = useInternationalization()
  const [isExpanded, setIsExpanded] = useState(false)
  const { currency, invoice, purchaseAmountCents } = transaction
  const payments = invoice?.payments ?? []
  const visiblePayments = isExpanded ? payments : payments.slice(0, COLLAPSED_ITEMS_COUNT)

  const renderProviderPaymentId = (payment: (typeof payments)[number]): ReactNode => {
    const url = getProviderPaymentUrl(payment)

    if (!url) return payment.providerPaymentId

    return (
      <ButtonLink
        external
        type="button"
        to={url}
        buttonProps={{ variant: 'inline', endIcon: 'outside' }}
      >
        {payment.providerPaymentId}
      </ButtonLink>
    )
  }

  const renderContent = (): JSX.Element => {
    if (!payments.length) {
      const hasPurchaseAmount = Number(purchaseAmountCents ?? 0) > 0

      return (
        <Typography variant="body" color="grey600" data-test={TRANSACTION_PAYMENTS_EMPTY_TEST_ID}>
          {hasPurchaseAmount
            ? translate('text_17984635537305a1bxx72bta')
            : translate('text_17984635537301tejwulh1lp', {
                amount: formatCreditAmount(0, currency),
              })}
        </Typography>
      )
    }

    return (
      <div className="flex flex-col gap-4 not-last-child:pb-4 not-last-child:shadow-b">
        {visiblePayments.map((payment) => (
          <div key={payment.id} className={tw(GRID)} data-test={TRANSACTION_PAYMENT_ITEM_TEST_ID}>
            <DetailRow
              label={translate('text_1741943835752p8v8nrgnuyl')}
              value={
                <TypographyWithCopy variant="body" color="grey700">
                  {payment.id}
                </TypographyWithCopy>
              }
            />
            <DetailRow
              label={translate('text_1737112054603c6phsbkyvmx')}
              value={renderProviderPaymentId(payment)}
            />
            <DetailRow
              label={translate('text_63eba8c65a6c8043feee2a0f')}
              value={
                <Status
                  {...payablePaymentStatusMapping({
                    payablePaymentStatus: payment.payablePaymentStatus ?? undefined,
                  })}
                />
              }
            />
          </div>
        ))}
        {visiblePayments.length < payments.length && (
          <div>
            <Button
              variant="inline"
              size="small"
              data-test={TRANSACTION_PAYMENTS_SEE_ALL_TEST_ID}
              onClick={() => setIsExpanded(true)}
            >
              {translate('text_1741943835752rff77n2oaj6')}
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <Typography variant="subhead1">{translate('text_1741943835752hd6fcwsfprn')}</Typography>
      {renderContent()}
    </section>
  )
}
