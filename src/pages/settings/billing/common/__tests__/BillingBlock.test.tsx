import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
  BillingBlock,
} from '../BillingBlock'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

type Query = Parameters<typeof BillingBlock<string[]>>[0]['query']

const renderBlock = (query: Query): void => {
  render(
    <BillingBlock title="Wallets" query={query}>
      {(wallets) => <span>{wallets.join(', ')}</span>}
    </BillingBlock>,
  )
}

describe('BillingBlock', () => {
  const refetch = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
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
})
