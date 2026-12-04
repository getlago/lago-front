import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_LOADING_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
  BillingBlock,
} from '../BillingBlock'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const BLOCK_TEST_ID = 'billing-wallets-block'

type Query = Parameters<typeof BillingBlock<string[]>>[0]['query']

const renderBlock = (query: Query, loadingState?: JSX.Element, toolbar?: JSX.Element): void => {
  render(
    <BillingBlock
      title="Wallets"
      description="Prepaid credits"
      toolbar={toolbar}
      query={query}
      isEmpty={(wallets) => wallets.length === 0}
      emptyState={<span>No wallets</span>}
      loadingState={loadingState}
      data-test={BLOCK_TEST_ID}
    >
      {(wallets) => <span>{wallets.join(', ')}</span>}
    </BillingBlock>,
  )
}

describe('BillingBlock', () => {
  const refetch = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the block is loading', () => {
    it('THEN should show its title and a skeleton', () => {
      renderBlock({ status: 'loading', refetch })

      expect(screen.getByTestId(BLOCK_TEST_ID)).toHaveTextContent('Wallets')
      expect(screen.getByTestId(BLOCK_TEST_ID)).toHaveTextContent('Prepaid credits')
      expect(screen.getByTestId(BILLING_BLOCK_LOADING_TEST_ID)).toBeInTheDocument()
    })

    it('WHEN the block has its own loading state THEN should show it instead', () => {
      renderBlock({ status: 'loading', refetch }, <span>Loading wallets</span>)

      expect(screen.getByText('Loading wallets')).toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_BLOCK_LOADING_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the block failed', () => {
    it('THEN should show the error with a Retry button that reloads the block', async () => {
      renderBlock({ status: 'error', refetch })

      expect(screen.getByTestId(BILLING_BLOCK_ERROR_TEST_ID)).toHaveTextContent(
        'text_1796402696638i0jnwoxrmev',
      )

      await userEvent.click(screen.getByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID))

      expect(refetch).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN the block loaded', () => {
    it('WHEN there is nothing to show THEN should show the empty state', () => {
      renderBlock({ status: 'success', data: [], refetch })

      expect(screen.getByText('No wallets')).toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN there is data THEN should render it', () => {
      renderBlock({ status: 'success', data: ['Usage credits', 'Events credits'], refetch })

      expect(screen.getByText('Usage credits, Events credits')).toBeInTheDocument()
      expect(screen.queryByText('No wallets')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN a toolbar', () => {
    it.each<[string, Query]>([
      ['loading', { status: 'loading', refetch }],
      ['failed', { status: 'error', refetch }],
      ['empty', { status: 'success', data: [], refetch }],
      ['loaded', { status: 'success', data: ['Usage credits'], refetch }],
    ])('WHEN the block is %s THEN should keep the toolbar', (_, query) => {
      renderBlock(query, undefined, <input aria-label="Search wallets" />)

      expect(screen.getByLabelText('Search wallets')).toBeInTheDocument()
    })
  })
})
