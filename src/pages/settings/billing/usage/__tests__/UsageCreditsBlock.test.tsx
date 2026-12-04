import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { initializeTranslations } from '~/core/apolloClient'
import { CurrencyEnum } from '~/generated/graphql'
import { preloadContextualLocale } from '~/hooks/core/useContextualLocale'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingWallet } from '../../common/types'
import {
  BILLING_CREDITS_EMPTY_STATE_TEST_ID,
  BILLING_CREDITS_REFRESH_BUTTON_TEST_ID,
  BILLING_CREDITS_WALLET_ROW_TEST_ID,
  BILLING_CREDITS_WALLET_STATUS_TEST_ID,
  UsageCreditsBlock,
} from '../UsageCreditsBlock'

const mockGetBillingWallets = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingWallets: (...args: unknown[]) => mockGetBillingWallets(...args),
}))

const WALLETS: BillingWallet[] = [
  {
    name: 'Billing Volume Credits',
    status: 'active',
    balanceCents: 70000,
    currency: CurrencyEnum.Usd,
  },
  {
    name: 'Usage Events Credits',
    status: 'terminated',
    balanceCents: 10030,
    currency: CurrencyEnum.Eur,
  },
]

const walletRows = async (): Promise<HTMLElement[]> =>
  screen.findAllByTestId(BILLING_CREDITS_WALLET_ROW_TEST_ID)

describe('UsageCreditsBlock', () => {
  beforeAll(async () => {
    await initializeTranslations()
    // The Status chip reads its own copy, loaded after its first render otherwise.
    await preloadContextualLocale('en')
  })

  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN wallets on the billing account', () => {
    beforeEach(() => {
      mockGetBillingWallets.mockResolvedValue(WALLETS)
    })

    it('THEN should list each one with its status, name and balance in its currency', async () => {
      render(<UsageCreditsBlock />)

      const [first, second] = await walletRows()

      expect(mockGetBillingWallets).toHaveBeenCalledWith('production-id')
      expect(within(first).getByTestId(BILLING_CREDITS_WALLET_STATUS_TEST_ID)).toHaveTextContent(
        'Active',
      )
      expect(first).toHaveTextContent(/^ActiveBilling Volume Credits\$700\.00$/)
      expect(within(second).getByTestId(BILLING_CREDITS_WALLET_STATUS_TEST_ID)).toHaveTextContent(
        'Terminated',
      )
      expect(second).toHaveTextContent(/^TerminatedUsage Events Credits€100\.30$/)
    })

    it('WHEN clicking Refresh THEN should load the wallets again', async () => {
      render(<UsageCreditsBlock />)

      await walletRows()
      mockGetBillingWallets.mockResolvedValue([WALLETS[0]])

      await userEvent.click(screen.getByTestId(BILLING_CREDITS_REFRESH_BUTTON_TEST_ID))

      await waitFor(() =>
        expect(screen.getAllByTestId(BILLING_CREDITS_WALLET_ROW_TEST_ID)).toHaveLength(1),
      )
      expect(mockGetBillingWallets).toHaveBeenCalledTimes(2)
    })
  })

  describe('GIVEN no wallet yet', () => {
    it('THEN should show the empty state, not an error', async () => {
      mockGetBillingWallets.mockResolvedValue([])

      render(<UsageCreditsBlock />)

      expect(await screen.findByTestId(BILLING_CREDITS_EMPTY_STATE_TEST_ID)).toHaveTextContent(
        'No credits yet',
      )
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_CREDITS_WALLET_ROW_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the wallets fail to load', () => {
    it('THEN should show the block error, and the wallets after a retry', async () => {
      mockGetBillingWallets
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce(WALLETS)

      render(<UsageCreditsBlock />)

      await userEvent.click(await screen.findByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID))

      expect(await walletRows()).toHaveLength(2)
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
