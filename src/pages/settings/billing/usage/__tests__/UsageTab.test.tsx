import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { initializeTranslations } from '~/core/apolloClient'
import { SelfServeApiError, SelfServeTimeoutError } from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import { BILLING_BLOCK_ERROR_TEST_ID } from '../../common/BillingBlock'
import { BillingCurrentUsage, BillingWallet } from '../../common/types'
import {
  BILLING_CREDITS_BLOCK_TEST_ID,
  BILLING_CREDITS_REFRESH_BUTTON_TEST_ID,
  BILLING_CREDITS_WALLET_ROW_TEST_ID,
} from '../UsageCreditsBlock'
import {
  BILLING_USAGE_BLOCK_TEST_ID,
  BILLING_USAGE_LINE_ROW_TEST_ID,
  BILLING_USAGE_REFRESH_BUTTON_TEST_ID,
} from '../UsageCurrentUsageBlock'
import {
  BILLING_USAGE_DETAILS_BLOCK_TEST_ID,
  BILLING_USAGE_DETAILS_EMPTY_STATE_TEST_ID,
} from '../UsageDetailsBlock'
import UsageTab from '../UsageTab'

const mockGetFromBillingAccounts = jest.fn()
const mockGetBillingWallets = jest.fn()
const mockGetBillingCurrentUsage = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('~/core/utils/billingAccounts', () => ({
  ...jest.requireActual('~/core/utils/billingAccounts'),
  getFromBillingAccounts: (...args: unknown[]) => mockGetFromBillingAccounts(...args),
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingWallets: (...args: unknown[]) => mockGetBillingWallets(...args),
  getBillingCurrentUsage: (...args: unknown[]) => mockGetBillingCurrentUsage(...args),
}))

const WALLETS: BillingWallet[] = [
  {
    name: 'Billing Volume Credits',
    status: 'active',
    balance_cents: 70000,
    currency: CurrencyEnum.Usd,
  },
]

const PERIOD = { from_datetime: '2026-11-11T00:00:00Z', to_datetime: '2026-12-10T23:59:59Z' }

const USAGE: BillingCurrentUsage = {
  plan_name: 'Lago Cloud',
  currency: CurrencyEnum.Usd,
  amount_cents: 0,
  ...PERIOD,
  lines: [{ name: 'Seats', unit: 'unit', units: '1.0', amount_cents: 0, ...PERIOD }],
}

const block = (testId: string): HTMLElement => screen.getByTestId(testId)

describe('UsageTab', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN both blocks load', () => {
    beforeEach(() => {
      mockGetBillingWallets.mockResolvedValue(WALLETS)
      mockGetBillingCurrentUsage.mockResolvedValue(USAGE)
    })

    it('THEN should show Credits, Usage and the Details shell in that order, without a request for Details', async () => {
      render(<UsageTab />)

      await screen.findByTestId(BILLING_CREDITS_WALLET_ROW_TEST_ID)
      await screen.findByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)

      const blocks = [
        BILLING_CREDITS_BLOCK_TEST_ID,
        BILLING_USAGE_BLOCK_TEST_ID,
        BILLING_USAGE_DETAILS_BLOCK_TEST_ID,
      ].map(block)

      expect(blocks[0].compareDocumentPosition(blocks[1])).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(blocks[1].compareDocumentPosition(blocks[2])).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(
        within(blocks[2]).getByTestId(BILLING_USAGE_DETAILS_EMPTY_STATE_TEST_ID),
      ).toHaveTextContent('Daily usage is not available yet')
      expect(mockGetFromBillingAccounts).not.toHaveBeenCalled()
    })

    it('WHEN clicking Refresh on Credits THEN should reload Credits only', async () => {
      render(<UsageTab />)

      await screen.findByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)
      await userEvent.click(await screen.findByTestId(BILLING_CREDITS_REFRESH_BUTTON_TEST_ID))

      await waitFor(() => expect(mockGetBillingWallets).toHaveBeenCalledTimes(2))
      expect(await screen.findByTestId(BILLING_CREDITS_WALLET_ROW_TEST_ID)).toBeInTheDocument()
      expect(mockGetBillingCurrentUsage).toHaveBeenCalledTimes(1)
    })

    it('WHEN clicking Refresh on Usage THEN should reload Usage only', async () => {
      render(<UsageTab />)

      await screen.findByTestId(BILLING_CREDITS_WALLET_ROW_TEST_ID)
      await userEvent.click(await screen.findByTestId(BILLING_USAGE_REFRESH_BUTTON_TEST_ID))

      await waitFor(() => expect(mockGetBillingCurrentUsage).toHaveBeenCalledTimes(2))
      expect(await screen.findByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)).toBeInTheDocument()
      expect(mockGetBillingWallets).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN Credits times out', () => {
    it('THEN should show the error in Credits and keep Usage working', async () => {
      mockGetBillingWallets.mockRejectedValue(
        new SelfServeTimeoutError('billing-accounts', new DOMException('', 'TimeoutError')),
      )
      mockGetBillingCurrentUsage.mockResolvedValue(USAGE)

      render(<UsageTab />)

      expect(await screen.findByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)).toBeInTheDocument()
      await waitFor(() =>
        expect(
          within(block(BILLING_CREDITS_BLOCK_TEST_ID)).getByTestId(BILLING_BLOCK_ERROR_TEST_ID),
        ).toBeInTheDocument(),
      )
      expect(
        within(block(BILLING_USAGE_BLOCK_TEST_ID)).queryByTestId(BILLING_BLOCK_ERROR_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN Usage answers a third-party error', () => {
    it('THEN should show the error in Usage and keep Credits working', async () => {
      mockGetBillingWallets.mockResolvedValue(WALLETS)
      mockGetBillingCurrentUsage.mockRejectedValue(
        new SelfServeApiError({
          serviceName: 'billing-accounts',
          status: 422,
          code: 'third_party_error',
          errorDetails: null,
        }),
      )

      render(<UsageTab />)

      expect(await screen.findByTestId(BILLING_CREDITS_WALLET_ROW_TEST_ID)).toBeInTheDocument()
      await waitFor(() =>
        expect(
          within(block(BILLING_USAGE_BLOCK_TEST_ID)).getByTestId(BILLING_BLOCK_ERROR_TEST_ID),
        ).toBeInTheDocument(),
      )
      expect(
        within(block(BILLING_CREDITS_BLOCK_TEST_ID)).queryByTestId(BILLING_BLOCK_ERROR_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })
})
