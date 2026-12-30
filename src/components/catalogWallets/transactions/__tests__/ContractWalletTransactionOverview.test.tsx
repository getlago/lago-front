import { render, screen } from '@testing-library/react'

import { ContractWalletTransactionStatusEnum } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { buildInboundTransaction, buildOutboundTransaction, TransactionDetails } from './fixtures'

import {
  ContractWalletTransactionOverview,
  TRANSACTION_AWAITING_PAYMENT_ALERT_TEST_ID,
} from '../ContractWalletTransactionOverview'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, data: Record<string, string | number> = {}): string =>
      Object.entries(data).reduce(
        (copy, [name, value]) => copy.replace(`{{${name}}}`, String(value)),
        jest.requireActual('../../../../../translations/base.json')[key] ?? key,
      ),
  }),
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    timezone: 'TZ_UTC',
    intlFormatDateTimeOrgaTZ: (date: string) => ({ date: date.slice(0, 10) }),
  }),
}))

const renderOverview = (transaction: TransactionDetails): void => {
  render(<ContractWalletTransactionOverview transaction={transaction} organizationSlug="acme" />, {
    wrapper: AllTheProviders,
  })
}

const getRowValue = (label: string): string | null | undefined =>
  screen.getByText(label).nextElementSibling?.textContent

describe('ContractWalletTransactionOverview', () => {
  describe('GIVEN a settled inbound transaction', () => {
    it.each([
      ['External ID', 'external-1'],
      ['Transaction ID', 'transaction-in'],
      ['Priority', '0'],
      ['PO number', 'PO-42'],
      ['Direction', 'Inbound'],
      ['Status', 'Settled'],
      ['Reason', 'Credit allocation'],
      ['Credit amount', '$100.00'],
      ['Purchase amount', '$80.00'],
      ['Available credit', '$25.00'],
      ['Created at', 'Jan 9, 2025 at 12:45:15 UTC'],
      ['Failed at', '-'],
      ['Settled at', 'Jan 10, 2025 at 08:00:01 UTC'],
      ['Wallet name', 'Prepaid'],
      ['Wallet code', 'prepaid'],
      ['Invoice number', 'INV-001'],
      ['Invoice ID', 'invoice-1'],
      ['Allocation type', 'Billing cycle'],
      ['Allocation code', 'monthly_grant'],
      ['region', 'eu'],
    ])('THEN the "%s" row should read "%s"', (label, value) => {
      renderOverview(buildInboundTransaction())

      expect(getRowValue(label)).toBe(value)
    })

    it('THEN should link the invoice, org slug included, in a new tab', () => {
      renderOverview(buildInboundTransaction())

      const link = screen.getByText('INV-001').closest('a')

      expect(link).toHaveAttribute('href', '/acme/customer/customer-1/invoice/invoice-1/overview')
      expect(link).toHaveAttribute('target', '_blank')
    })
  })

  describe('GIVEN a transaction granted by a credit allocation', () => {
    it('THEN should link the allocation, org slug included, in a new tab', () => {
      renderOverview(buildInboundTransaction())

      const link = screen.getByText('monthly_grant').closest('a')

      expect(link).toHaveAttribute(
        'href',
        '/acme/contracts/contract-1/wallets/wallet-1/credit-allocations/allocation-1',
      )
      expect(link).toHaveAttribute('target', '_blank')
    })

    it('WHEN the allocation was deleted THEN should show it as deleted, without a link', () => {
      renderOverview(buildInboundTransaction({ creditAllocationDeletedAt: '2025-02-01T10:00:00Z' }))

      expect(getRowValue('Allocation code')).toBe('monthly_grant (deleted)')
      expect(screen.getByText('monthly_grant (deleted)').closest('a')).toBeNull()
    })
  })

  describe('GIVEN an outbound transaction', () => {
    it.each([
      'External ID',
      'Priority',
      'Purchase amount',
      'Available credit',
      'Allocation type',
      'Allocation code',
    ])('THEN the "%s" row should be a dash', (label) => {
      renderOverview(buildOutboundTransaction())

      expect(getRowValue(label)).toBe('-')
    })
  })

  describe('GIVEN a transaction whose invoice requires a successful payment', () => {
    it('WHEN it is neither settled nor invoiced THEN an alert should replace the invoice rows', () => {
      renderOverview(
        buildInboundTransaction({
          status: ContractWalletTransactionStatusEnum.Pending,
          invoiceRequiresSuccessfulPayment: true,
          settledAt: null,
          invoice: null,
        }),
      )

      expect(screen.getByTestId(TRANSACTION_AWAITING_PAYMENT_ALERT_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByText('Invoice number')).not.toBeInTheDocument()
      expect(screen.queryByText('Invoice ID')).not.toBeInTheDocument()
    })

    it.each([
      ['settled', { invoice: null }],
      ['invoiced', { settledAt: null }],
    ])('WHEN it is %s THEN should keep the invoice rows', (_, overrides) => {
      renderOverview(
        buildInboundTransaction({ invoiceRequiresSuccessfulPayment: true, ...overrides }),
      )

      expect(
        screen.queryByTestId(TRANSACTION_AWAITING_PAYMENT_ALERT_TEST_ID),
      ).not.toBeInTheDocument()
      expect(screen.getByText('Invoice number')).toBeInTheDocument()
    })
  })
})
