import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionReasonEnum,
  ContractWalletTransactionStatusEnum,
  CurrencyEnum,
  GetContractWalletTransactionForDetailsQuery,
  PayablePaymentStatusEnum,
  WalletCreditAllocationTriggerEnum,
} from '~/generated/graphql'

export type TransactionDetails = NonNullable<
  GetContractWalletTransactionForDetailsQuery['contractWalletTransaction']
>
type TransactionInvoice = NonNullable<TransactionDetails['invoice']>
type TransactionPayment = NonNullable<TransactionInvoice['payments']>[number]

export const buildPayment = (overrides: Partial<TransactionPayment> = {}): TransactionPayment => ({
  __typename: 'Payment',
  id: 'payment-1',
  providerPaymentId: 'provider-payment-1',
  paymentProviderType: null,
  payablePaymentStatus: PayablePaymentStatusEnum.Succeeded,
  ...overrides,
})

export const buildInvoice = (
  payments: TransactionPayment[] = [buildPayment()],
): TransactionInvoice => ({
  __typename: 'Invoice',
  id: 'invoice-1',
  number: 'INV-001',
  customer: { __typename: 'Customer', id: 'customer-1' },
  payments,
})

export const buildInboundTransaction = (
  overrides: Partial<TransactionDetails> = {},
): TransactionDetails => ({
  __typename: 'ContractWalletTransaction',
  id: 'transaction-in',
  externalId: 'external-1',
  priority: 0,
  direction: ContractWalletTransactionDirectionEnum.Inbound,
  status: ContractWalletTransactionStatusEnum.Settled,
  reason: ContractWalletTransactionReasonEnum.CreditAllocation,
  creditAmountCents: '10000',
  purchaseAmountCents: '8000',
  remainingCreditAmountCents: '2500',
  currency: CurrencyEnum.Usd,
  createdAt: '2025-01-09T12:45:15Z',
  failedAt: null,
  settledAt: '2025-01-10T08:00:01Z',
  allocationType: WalletCreditAllocationTriggerEnum.BillingCycle,
  creditAllocationCode: 'monthly_grant',
  creditAllocationDeletedAt: null,
  creditAllocationId: 'allocation-1',
  invoiceRequiresSuccessfulPayment: false,
  wallet: {
    __typename: 'ContractWallet',
    id: 'wallet-1',
    name: 'Prepaid',
    code: 'prepaid',
    contract: { __typename: 'Contract', id: 'contract-1', purchaseOrderNumber: 'PO-42' },
  },
  invoice: buildInvoice(),
  metadata: [{ __typename: 'ItemMetadata', key: 'region', value: 'eu' }],
  ...overrides,
})

export const buildOutboundTransaction = (
  overrides: Partial<TransactionDetails> = {},
): TransactionDetails =>
  buildInboundTransaction({
    id: 'transaction-out',
    externalId: null,
    priority: null,
    direction: ContractWalletTransactionDirectionEnum.Outbound,
    reason: ContractWalletTransactionReasonEnum.InvoiceApplication,
    purchaseAmountCents: null,
    remainingCreditAmountCents: null,
    allocationType: null,
    creditAllocationCode: null,
    creditAllocationId: null,
    metadata: null,
    ...overrides,
  })
