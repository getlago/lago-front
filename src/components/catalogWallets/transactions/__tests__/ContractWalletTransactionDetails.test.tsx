import { ApolloError } from '@apollo/client'
import { render, screen } from '@testing-library/react'

import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { addToast } from '~/core/apolloClient'
import {
  ContractWalletTransactionStatusEnum,
  GetContractWalletTransactionForDetailsQuery,
  LagoApiError,
} from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { buildInboundTransaction, buildOutboundTransaction, TransactionDetails } from './fixtures'

import {
  ContractWalletTransactionDetails,
  TRANSACTION_DETAILS_AMOUNT_TEST_ID,
  TRANSACTION_DETAILS_AVAILABLE_TEST_ID,
  TRANSACTION_DETAILS_DATE_TEST_ID,
  TRANSACTION_DETAILS_LOADING_TEST_ID,
  TRANSACTION_DETAILS_TEST_ID,
} from '../ContractWalletTransactionDetails'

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

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

type QueryResult = {
  data?: GetContractWalletTransactionForDetailsQuery
  loading: boolean
  error?: ApolloError
}

const mockUseDetailsQuery = jest.fn<QueryResult, [unknown]>()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetContractWalletTransactionForDetailsQuery: (options: unknown) =>
    mockUseDetailsQuery(options),
}))

const mockOnNotFound = jest.fn()

const renderDetails = (): void => {
  render(
    <ContractWalletTransactionDetails
      transactionId="transaction-in"
      organizationSlug="acme"
      onNotFound={mockOnNotFound}
    />,
    { wrapper: AllTheProviders },
  )
}

const renderTransaction = (transaction: TransactionDetails): void => {
  mockUseDetailsQuery.mockReturnValue({
    loading: false,
    data: { __typename: 'Query', contractWalletTransaction: transaction },
  })
  renderDetails()
}

const buildError = (code: string, details?: Record<string, string[]>): ApolloError =>
  new ApolloError({ graphQLErrors: [{ message: code, extensions: { code, details } }] })

const getTabTitles = (): (string | null)[] =>
  screen.getAllByRole('tab').map((tab) => tab.textContent)

describe('ContractWalletTransactionDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN an inbound transaction', () => {
    it('WHEN it is settled THEN should show its signed amount, available credits and date', () => {
      renderTransaction(buildInboundTransaction())

      expect(screen.getByTestId(TRANSACTION_DETAILS_AMOUNT_TEST_ID)).toHaveTextContent('+$100.00')
      expect(screen.getByTestId(TRANSACTION_DETAILS_AVAILABLE_TEST_ID)).toHaveTextContent(
        'Available: $25.00',
      )
      expect(screen.getByTestId(TRANSACTION_DETAILS_DATE_TEST_ID).textContent).toBe('2025-01-09')
    })

    it.each([
      [ContractWalletTransactionStatusEnum.Pending, 'Pending • 2025-01-09'],
      [ContractWalletTransactionStatusEnum.Failed, 'Failed • 2025-01-09'],
    ])('WHEN it is %s THEN should prefix the date with the status', (status, copy) => {
      renderTransaction(buildInboundTransaction({ status }))

      expect(screen.getByTestId(TRANSACTION_DETAILS_DATE_TEST_ID).textContent).toBe(copy)
    })

    it('THEN should offer the payments and consumption tabs', () => {
      renderTransaction(buildInboundTransaction())

      expect(getTabTitles()).toEqual(['Overview', 'Payments', 'Consumption'])
    })
  })

  describe('GIVEN an outbound transaction', () => {
    it('THEN should show no available credits and the fundings tab only', () => {
      renderTransaction(buildOutboundTransaction())

      expect(screen.getByTestId(TRANSACTION_DETAILS_AMOUNT_TEST_ID)).toHaveTextContent('-$100.00')
      expect(screen.queryByTestId(TRANSACTION_DETAILS_AVAILABLE_TEST_ID)).not.toBeInTheDocument()
      expect(getTabTitles()).toEqual(['Overview', 'Fundings'])
    })
  })

  describe('GIVEN no transaction yet', () => {
    it('WHEN loading THEN should show the skeleton', () => {
      mockUseDetailsQuery.mockReturnValue({ loading: true })
      renderDetails()

      expect(screen.getByTestId(TRANSACTION_DETAILS_LOADING_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN the query fails', () => {
    it('WHEN the transaction is not found THEN should toast and leave', () => {
      mockUseDetailsQuery.mockReturnValue({
        loading: false,
        error: buildError('not_found', { walletTransaction: ['not_found'] }),
      })
      renderDetails()

      expect(mockUseDetailsQuery).toHaveBeenCalledWith(
        expect.objectContaining({ context: { silentErrorCodes: [LagoApiError.NotFound] } }),
      )
      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      expect(mockOnNotFound).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId(GENERIC_PLACEHOLDER_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN it is any other error THEN should show the placeholder and stay open', () => {
      mockUseDetailsQuery.mockReturnValue({ loading: false, error: buildError('internal_error') })
      renderDetails()

      expect(screen.getByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(TRANSACTION_DETAILS_TEST_ID)).not.toBeInTheDocument()
      expect(mockOnNotFound).not.toHaveBeenCalled()
    })
  })
})
