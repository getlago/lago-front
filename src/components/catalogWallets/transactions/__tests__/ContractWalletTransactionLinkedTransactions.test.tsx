import { InMemoryCache } from '@apollo/client'
import { MockedProvider } from '@apollo/client/testing'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { queryFieldPolicies } from '~/core/apolloClient/cache'
import {
  ContractWalletTransactionReasonEnum,
  ContractWalletTransactionStatusEnum,
  CurrencyEnum,
  GetContractWalletConsumptionsForLinkedTransactionsDocument,
  GetContractWalletConsumptionsForLinkedTransactionsQuery,
} from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { buildInboundTransaction, buildOutboundTransaction, TransactionDetails } from './fixtures'

import {
  ContractWalletTransactionLinkedTransactions,
  LINKED_TRANSACTION_ITEM_TEST_ID,
  LINKED_TRANSACTIONS_BALANCE_TEST_ID,
  LINKED_TRANSACTIONS_EMPTY_TEST_ID,
  LINKED_TRANSACTIONS_LOADING_TEST_ID,
  LINKED_TRANSACTIONS_SEE_ALL_TEST_ID,
} from '../ContractWalletTransactionLinkedTransactions'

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

type QueryResult = {
  data?: GetContractWalletConsumptionsForLinkedTransactionsQuery
  loading: boolean
  error?: Error
}

const mockUseConsumptionsQuery = jest.fn<QueryResult, [unknown]>()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetContractWalletConsumptionsForLinkedTransactionsQuery: (options: unknown) =>
    mockUseConsumptionsQuery(options),
}))

const buildConsumptions = ({
  count,
  totalCount,
  page = 1,
}: {
  count: number
  totalCount: number
  page?: number
}): GetContractWalletConsumptionsForLinkedTransactionsQuery => ({
  __typename: 'Query',
  contractWalletConsumptions: {
    __typename: 'ContractWalletConsumptionCollection',
    collection: Array.from({ length: count }, (_, index) => ({
      __typename: 'ContractWalletConsumption',
      id: `consumption-${page}-${index}`,
      creditAmountCents: '7500',
      currency: CurrencyEnum.Usd,
      createdAt: '2025-07-01T12:00:00Z',
      inboundTransaction: {
        __typename: 'ContractWalletTransaction',
        id: `inbound-${index}`,
        reason: ContractWalletTransactionReasonEnum.TopUp,
      },
      outboundTransaction: {
        __typename: 'ContractWalletTransaction',
        id: `outbound-${index}`,
        reason: ContractWalletTransactionReasonEnum.InvoiceApplication,
      },
    })),
    metadata: {
      __typename: 'CollectionMetadata',
      currentPage: page,
      totalPages: Math.ceil(totalCount / 20),
      totalCount,
    },
  },
})

const mockConsumptions = (options: { count: number; totalCount: number }): void => {
  mockUseConsumptionsQuery.mockReturnValue({ loading: false, data: buildConsumptions(options) })
}

const renderLinkedTransactions = (transaction: TransactionDetails): void => {
  render(
    <ContractWalletTransactionLinkedTransactions
      transaction={transaction}
      organizationSlug="acme"
    />,
    { wrapper: AllTheProviders },
  )
}

describe('ContractWalletTransactionLinkedTransactions', () => {
  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN each direction', () => {
    it.each([
      ['inbound', buildInboundTransaction(), 'outbound-0', 'Invoice application'],
      ['outbound', buildOutboundTransaction(), 'inbound-0', 'Credit top-up'],
    ])(
      'WHEN the transaction is %s THEN should link the other side of the consumption',
      (_, transaction, linkedId, linkedReason) => {
        mockConsumptions({ count: 1, totalCount: 1 })
        renderLinkedTransactions(transaction)

        const item = within(screen.getByTestId(LINKED_TRANSACTION_ITEM_TEST_ID))
        const link = item.getByText(linkedId).closest('a')

        expect(link).toHaveAttribute(
          'href',
          `/acme/contracts/contract-1/wallets/wallet-1/overview/wallet-transactions?transactionId=${linkedId}`,
        )
        expect(link).toHaveAttribute('target', '_blank')
        expect(item.getByText(linkedReason)).toBeInTheDocument()
        expect(item.getByText('$75.00')).toBeInTheDocument()
        expect(item.getByText('Jul 1, 2025 at 12:00:00 UTC')).toBeInTheDocument()
      },
    )

    it('WHEN the transaction is outbound THEN should not show a balance', () => {
      mockConsumptions({ count: 1, totalCount: 1 })
      renderLinkedTransactions(buildOutboundTransaction())

      expect(screen.queryByTestId(LINKED_TRANSACTIONS_BALANCE_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN an inbound balance', () => {
    it.each([
      [ContractWalletTransactionStatusEnum.Settled, '2500', '$100.00', '$25.00'],
      [ContractWalletTransactionStatusEnum.Pending, null, '$0.00', '$0.00'],
    ])(
      'WHEN it is %s THEN should show the settled and available credits',
      (status, remainingCreditAmountCents, settled, available) => {
        mockConsumptions({ count: 0, totalCount: 0 })
        renderLinkedTransactions(buildInboundTransaction({ status, remainingCreditAmountCents }))

        const balance = within(screen.getByTestId(LINKED_TRANSACTIONS_BALANCE_TEST_ID))

        expect(balance.getByText('Settled').nextElementSibling).toHaveTextContent(settled)
        expect(balance.getByText('Available').nextElementSibling).toHaveTextContent(available)
      },
    )
  })

  describe('GIVEN more linked transactions than the collapsed list shows', () => {
    it('WHEN asking for all of them THEN should fetch full pages, then follow the pager', async () => {
      mockConsumptions({ count: 3, totalCount: 45 })
      renderLinkedTransactions(buildInboundTransaction())

      expect(mockUseConsumptionsQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({
          variables: {
            contractWalletId: 'wallet-1',
            walletTransactionId: 'transaction-in',
            page: 1,
            limit: 3,
          },
          context: { silentError: true },
        }),
      )

      await userEvent.click(screen.getByTestId(LINKED_TRANSACTIONS_SEE_ALL_TEST_ID))

      expect(mockUseConsumptionsQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({ variables: expect.objectContaining({ page: 1, limit: 20 }) }),
      )
      expect(screen.queryByTestId(LINKED_TRANSACTIONS_SEE_ALL_TEST_ID)).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'next page' }))

      expect(mockUseConsumptionsQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({ variables: expect.objectContaining({ page: 2, limit: 20 }) }),
      )
    })

    it('WHEN there are exactly 3 THEN should not offer to see more', () => {
      mockConsumptions({ count: 3, totalCount: 3 })
      renderLinkedTransactions(buildInboundTransaction())

      expect(screen.queryByTestId(LINKED_TRANSACTIONS_SEE_ALL_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN another page of the same transaction is already cached', () => {
    it('WHEN the tab is opened again THEN should wait for the first 3 instead of showing it', async () => {
      const { useGetContractWalletConsumptionsForLinkedTransactionsQuery: useActualQuery } =
        jest.requireActual('~/generated/graphql')

      mockUseConsumptionsQuery.mockImplementation((options) => useActualQuery(options))

      const transaction = buildInboundTransaction()
      const variables = {
        contractWalletId: transaction.wallet.id,
        walletTransactionId: transaction.id,
      }
      const query = GetContractWalletConsumptionsForLinkedTransactionsDocument
      const cache = new InMemoryCache({
        typePolicies: { Query: { fields: queryFieldPolicies } },
      })

      cache.writeQuery({
        query,
        variables: { ...variables, page: 2, limit: 20 },
        data: buildConsumptions({ count: 20, totalCount: 45, page: 2 }),
      })

      render(
        <MockedProvider
          cache={cache}
          defaultOptions={{ watchQuery: { fetchPolicy: 'cache-and-network' } }}
          mocks={[
            {
              request: { query, variables: { ...variables, page: 1, limit: 3 } },
              result: { data: buildConsumptions({ count: 3, totalCount: 45 }) },
            },
          ]}
        >
          <ContractWalletTransactionLinkedTransactions
            transaction={transaction}
            organizationSlug="acme"
          />
        </MockedProvider>,
      )

      expect(screen.queryAllByTestId(LINKED_TRANSACTION_ITEM_TEST_ID)).toHaveLength(0)
      expect(await screen.findAllByTestId(LINKED_TRANSACTION_ITEM_TEST_ID)).toHaveLength(3)
    })
  })

  describe('GIVEN no linked transaction to show', () => {
    it('WHEN the list is empty THEN should show the empty text', () => {
      mockConsumptions({ count: 0, totalCount: 0 })
      renderLinkedTransactions(buildInboundTransaction())

      expect(screen.getByTestId(LINKED_TRANSACTIONS_EMPTY_TEST_ID)).toBeInTheDocument()
    })

    it('WHEN loading THEN should show a skeleton', () => {
      mockUseConsumptionsQuery.mockReturnValue({ loading: true })
      renderLinkedTransactions(buildInboundTransaction())

      expect(screen.getByTestId(LINKED_TRANSACTIONS_LOADING_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(LINKED_TRANSACTIONS_EMPTY_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN the query fails THEN should show the error placeholder', () => {
      mockUseConsumptionsQuery.mockReturnValue({ loading: false, error: new Error('boom') })
      renderLinkedTransactions(buildInboundTransaction())

      expect(screen.getByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
    })
  })
})
