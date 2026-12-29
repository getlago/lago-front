import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  buildGoCardlessPaymentUrl,
  buildStripePaymentUrl,
  buildWhopPaymentUrl,
} from '~/core/constants/externalUrls'
import { ProviderTypeEnum } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { buildInboundTransaction, buildInvoice, buildPayment, TransactionDetails } from './fixtures'

import {
  ContractWalletTransactionPayments,
  TRANSACTION_PAYMENT_ITEM_TEST_ID,
  TRANSACTION_PAYMENTS_EMPTY_TEST_ID,
  TRANSACTION_PAYMENTS_SEE_ALL_TEST_ID,
} from '../ContractWalletTransactionPayments'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, data: Record<string, string | number> = {}): string =>
      Object.entries(data).reduce(
        (copy, [name, value]) => copy.replace(`{{${name}}}`, String(value)),
        jest.requireActual('../../../../../translations/base.json')[key] ?? key,
      ),
  }),
}))

const renderPayments = (overrides: Partial<TransactionDetails>): void => {
  render(<ContractWalletTransactionPayments transaction={buildInboundTransaction(overrides)} />, {
    wrapper: AllTheProviders,
  })
}

const buildPayments = (count: number): ReturnType<typeof buildPayment>[] =>
  Array.from({ length: count }, (_, index) => buildPayment({ id: `payment-${index}` }))

describe('ContractWalletTransactionPayments', () => {
  describe('GIVEN no payment', () => {
    it.each([
      ['a purchase amount', '8000', 'No payment has been recorded for this wallet transaction.'],
      [
        'a zero purchase amount',
        '0',
        'No payment was required because the purchase amount was $0.00.',
      ],
      [
        'no purchase amount',
        null,
        'No payment was required because the purchase amount was $0.00.',
      ],
    ])('WHEN there is %s THEN should explain it', (_, purchaseAmountCents, copy) => {
      renderPayments({ purchaseAmountCents, invoice: null })

      expect(screen.getByTestId(TRANSACTION_PAYMENTS_EMPTY_TEST_ID)).toHaveTextContent(copy)
    })
  })

  describe('GIVEN a payment', () => {
    it.each([
      [ProviderTypeEnum.Stripe, buildStripePaymentUrl('provider-payment-1')],
      [ProviderTypeEnum.Gocardless, buildGoCardlessPaymentUrl('provider-payment-1')],
    ])('WHEN it went through %s THEN should link to the provider', (paymentProviderType, url) => {
      renderPayments({ invoice: buildInvoice([buildPayment({ paymentProviderType })]) })

      expect(screen.getByText('provider-payment-1').closest('a')).toHaveAttribute('href', url)
    })

    it('WHEN it went through Whop THEN should link to the account payment', () => {
      renderPayments({
        invoice: buildInvoice([
          buildPayment({
            paymentProviderType: ProviderTypeEnum.Whop,
            paymentProvider: {
              __typename: 'WhopProvider',
              id: 'whop-1',
              accountId: 'biz_1',
              sandbox: true,
            },
          }),
        ]),
      })

      expect(screen.getByText('provider-payment-1').closest('a')).toHaveAttribute(
        'href',
        buildWhopPaymentUrl({
          accountId: 'biz_1',
          providerPaymentId: 'provider-payment-1',
          sandbox: true,
        }),
      )
    })

    it('WHEN the provider has no payment page THEN should render plain text', () => {
      renderPayments({
        invoice: buildInvoice([buildPayment({ paymentProviderType: ProviderTypeEnum.Adyen })]),
      })

      expect(screen.getByText('provider-payment-1').closest('a')).toBeNull()
    })
  })

  describe('GIVEN several payments', () => {
    it('WHEN there are 3 THEN should not offer to see more', () => {
      renderPayments({ invoice: buildInvoice(buildPayments(3)) })

      expect(screen.getAllByTestId(TRANSACTION_PAYMENT_ITEM_TEST_ID)).toHaveLength(3)
      expect(screen.queryByTestId(TRANSACTION_PAYMENTS_SEE_ALL_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN there are 5 THEN should show 3, then all of them on demand', async () => {
      renderPayments({ invoice: buildInvoice(buildPayments(5)) })

      expect(screen.getAllByTestId(TRANSACTION_PAYMENT_ITEM_TEST_ID)).toHaveLength(3)

      await userEvent.click(screen.getByTestId(TRANSACTION_PAYMENTS_SEE_ALL_TEST_ID))

      expect(screen.getAllByTestId(TRANSACTION_PAYMENT_ITEM_TEST_ID)).toHaveLength(5)
      expect(screen.queryByTestId(TRANSACTION_PAYMENTS_SEE_ALL_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
