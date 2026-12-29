import { act, fireEvent, render, screen } from '@testing-library/react'

import { GENERIC_PLACEHOLDER_TITLE_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import { addToast } from '~/core/apolloClient'
import { copyToClipboard } from '~/core/utils/copyToClipboard'
import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionForTransactionsSectionFragment,
  ContractWalletTransactionReasonEnum,
  ContractWalletTransactionStatusEnum,
  CurrencyEnum,
  GetContractWalletTransactionsForTransactionsSectionQuery,
} from '~/generated/graphql'
import { DEBOUNCE_SEARCH_MS } from '~/hooks/useDebouncedSearch'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import {
  CONTRACT_WALLET_TRANSACTIONS_COPY_ID_ACTION_TEST_ID,
  CONTRACT_WALLET_TRANSACTIONS_SEARCH_INPUT_TEST_ID,
  CONTRACT_WALLET_TRANSACTIONS_SECTION_TEST_ID,
  CONTRACT_WALLET_TRANSACTIONS_TOP_UP_TEST_ID,
  CONTRACT_WALLET_TRANSACTIONS_VIEW_ACTION_TEST_ID,
  ContractWalletTransactionsSection,
} from '../ContractWalletTransactionsSection'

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

const mockOpenDrawer = jest.fn<void, [{ transactionId: string; onClose?: () => void }]>()

jest.mock('../useContractWalletTransactionDrawer', () => ({
  useContractWalletTransactionDrawer: () => ({ openDrawer: mockOpenDrawer }),
}))

jest.mock('~/core/utils/copyToClipboard', () => ({
  copyToClipboard: jest.fn(),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

type QueryResult = {
  data?: GetContractWalletTransactionsForTransactionsSectionQuery
  loading: boolean
  error?: Error
}

let mockQueryVariables: { searchTerm?: string } = {}

const mockGetTransactions = jest.fn()

const mockUseTransactionsQuery = jest.fn<QueryResult, [unknown]>()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetContractWalletTransactionsForTransactionsSectionLazyQuery: (options: unknown) => [
    mockGetTransactions,
    { ...mockUseTransactionsQuery(options), variables: mockQueryVariables },
  ],
}))

type Transaction = ContractWalletTransactionForTransactionsSectionFragment

const buildTransaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  __typename: 'ContractWalletTransaction',
  id: 'transaction-1',
  direction: ContractWalletTransactionDirectionEnum.Inbound,
  reason: ContractWalletTransactionReasonEnum.TopUp,
  status: ContractWalletTransactionStatusEnum.Settled,
  priority: 0,
  creditAmountCents: '10000',
  remainingCreditAmountCents: '2500',
  currency: CurrencyEnum.Usd,
  createdAt: '2025-01-09T12:00:00Z',
  ...overrides,
})

const mockTransactions = (collection: Transaction[]): void => {
  mockUseTransactionsQuery.mockReturnValue({
    loading: false,
    data: {
      __typename: 'Query',
      contractWalletTransactions: {
        __typename: 'ContractWalletTransactionCollection',
        collection,
        metadata: {
          __typename: 'CollectionMetadata',
          currentPage: 1,
          totalPages: 1,
          totalCount: collection.length,
        },
      },
    },
  })
}

const flushDebounce = (): void => {
  act(() => {
    jest.advanceTimersByTime(DEBOUNCE_SEARCH_MS)
  })
}

const renderSection = ({
  search = '',
  onTopUp,
}: { search?: string; onTopUp?: () => void } = {}): void => {
  window.history.pushState({}, '', `/wallet${search}`)
  render(<ContractWalletTransactionsSection walletId="wallet-1" onTopUp={onTopUp} />, {
    wrapper: AllTheProviders,
  })
  flushDebounce()
}

const getCells = (): (string | null)[] =>
  screen
    .getAllByRole('cell')
    .slice(0, 3)
    .map((cell) => cell.textContent)

describe('ContractWalletTransactionsSection', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()
    mockQueryVariables = {}
    mockTransactions([buildTransaction()])
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('GIVEN a transaction row', () => {
    it.each([
      [
        'a settled inbound transaction',
        buildTransaction(),
        ['Credit top-up2025-01-09', '0', '+$100.00Available: $25.00'],
      ],
      [
        'a pending inbound transaction',
        buildTransaction({
          status: ContractWalletTransactionStatusEnum.Pending,
          priority: 5,
          remainingCreditAmountCents: null,
        }),
        ['Credit top-up2025-01-09 • Pending', '5', '+$100.00Available: $0.00'],
      ],
      [
        'an outbound transaction',
        buildTransaction({
          direction: ContractWalletTransactionDirectionEnum.Outbound,
          reason: ContractWalletTransactionReasonEnum.Void,
          priority: null,
          remainingCreditAmountCents: null,
        }),
        ['Credit void2025-01-09', '-', '-$100.00-'],
      ],
    ])('WHEN it is %s THEN should describe it', (_, transaction, cells) => {
      mockTransactions([transaction])
      renderSection()

      expect(getCells()).toEqual(cells)
    })

    it.each([
      [ContractWalletTransactionStatusEnum.Failed, true],
      [ContractWalletTransactionStatusEnum.Pending, false],
    ])('WHEN it is %s THEN the amount strike-through should be %s', (status, isStruck) => {
      mockTransactions([buildTransaction({ status })])
      renderSection()

      expect(screen.getByText('+$100.00').classList.contains('line-through')).toBe(isStruck)
    })

    it('WHEN it is clicked THEN should open its details', () => {
      renderSection()
      fireEvent.click(screen.getByText('Credit top-up'))

      expect(mockOpenDrawer).toHaveBeenCalledWith({ transactionId: 'transaction-1' })
    })

    it('WHEN "View transaction" is used THEN should open its details', () => {
      renderSection()
      fireEvent.click(screen.getByTestId(OPEN_ACTION_BUTTON_TEST_ID))
      fireEvent.click(screen.getByTestId(CONTRACT_WALLET_TRANSACTIONS_VIEW_ACTION_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledWith({ transactionId: 'transaction-1' })
    })

    it('WHEN "Copy transaction id" is used THEN should copy it and say so', () => {
      renderSection()
      fireEvent.click(screen.getByTestId(OPEN_ACTION_BUTTON_TEST_ID))
      fireEvent.click(screen.getByTestId(CONTRACT_WALLET_TRANSACTIONS_COPY_ID_ACTION_TEST_ID))

      expect(copyToClipboard).toHaveBeenCalledWith('transaction-1')
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'info' }))
    })
  })

  describe('GIVEN the query', () => {
    it('WHEN the URL carries a page and filters THEN should send them', () => {
      renderSection({
        search:
          '?page=2&cwt_contractWalletTransactionDirection=inbound&cwt_contractWalletTransactionAllocationCode=grant',
      })

      expect(mockUseTransactionsQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({
          variables: {
            contractWalletId: 'wallet-1',
            page: 2,
            limit: 20,
            direction: 'inbound',
            creditAllocationCode: 'grant',
          },
          context: { silentError: true },
        }),
      )
    })

    it.each([
      [
        'no filter',
        '',
        'No wallet transactions have been added yet',
        'Top-ups, credit allocations, invoice applications, and voids will appear here.',
      ],
      [
        'a filter',
        '?cwt_contractWalletTransactionStatus=failed',
        'No wallet transactions found',
        'Could you adjust your filters?',
      ],
    ])('WHEN it returns nothing with %s THEN should say so', (_, search, title, subtitle) => {
      mockTransactions([])
      renderSection({ search })

      expect(screen.getByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID)).toHaveTextContent(title)
      expect(screen.getByText(subtitle)).toBeInTheDocument()
    })

    it.each([
      ['no filter', ''],
      ['a filter', '?cwt_contractWalletTransactionStatus=failed'],
    ])('WHEN it fails with %s THEN should offer a reload', (_, search) => {
      mockUseTransactionsQuery.mockReturnValue({ loading: false, error: new Error('boom') })
      renderSection({ search })

      expect(screen.getByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID)).toHaveTextContent(
        'Something went wrong',
      )
      expect(screen.queryByText(/keyword/)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the search input', () => {
    const search = (value: string): void => {
      const input = screen
        .getByTestId(CONTRACT_WALLET_TRANSACTIONS_SEARCH_INPUT_TEST_ID)
        .querySelector('input') as HTMLInputElement

      fireEvent.change(input, { target: { value } })
      flushDebounce()
    }

    it('WHEN a term is typed THEN should send it and go back to the first page', () => {
      renderSection({ search: '?page=2&cwt_contractWalletTransactionStatus=settled' })
      mockGetTransactions.mockClear()
      search('monthly')

      expect(testMockNavigateFn).toHaveBeenCalledWith(
        { search: 'cwt_contractWalletTransactionStatus=settled' },
        { replace: true },
      )
      expect(mockGetTransactions).toHaveBeenCalledTimes(1)
      expect(mockGetTransactions).toHaveBeenCalledWith({ variables: { searchTerm: 'monthly' } })
    })

    it.each([
      ['no filter', ''],
      ['a filter', '?cwt_contractWalletTransactionStatus=failed'],
    ])('WHEN it matches nothing with %s THEN should suggest another keyword', (_, url) => {
      mockQueryVariables = { searchTerm: 'unknown' }
      mockTransactions([])
      renderSection({ search: url })

      expect(screen.getByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID)).toHaveTextContent(
        'No wallet transactions found',
      )
      expect(screen.getByText('Could you enter another keyword?')).toBeInTheDocument()
    })
  })

  describe('GIVEN the top-up action', () => {
    it('WHEN the wallet can be topped up THEN should call the opener', () => {
      const onTopUp = jest.fn()

      renderSection({ onTopUp })
      fireEvent.click(screen.getByTestId(CONTRACT_WALLET_TRANSACTIONS_TOP_UP_TEST_ID))

      expect(onTopUp).toHaveBeenCalledTimes(1)
    })

    it('WHEN it cannot THEN should keep the list without the action', () => {
      renderSection()

      expect(screen.getByTestId(CONTRACT_WALLET_TRANSACTIONS_SECTION_TEST_ID)).toBeInTheDocument()
      expect(
        screen.queryByTestId(CONTRACT_WALLET_TRANSACTIONS_TOP_UP_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN a linked transaction in the URL', () => {
    it('THEN should open it, and closing it should only drop its own param', () => {
      renderSection({ search: '?page=2&transactionId=transaction-9' })

      expect(mockOpenDrawer).toHaveBeenCalledWith({
        transactionId: 'transaction-9',
        onClose: expect.any(Function),
      })

      mockOpenDrawer.mock.calls[0][0].onClose?.()

      expect(testMockNavigateFn).toHaveBeenCalledWith({ search: 'page=2' }, { replace: true })
    })

    it('WHEN there is none THEN should not open anything', () => {
      renderSection()

      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })
  })
})
