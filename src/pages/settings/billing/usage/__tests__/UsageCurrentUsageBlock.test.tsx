import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { initializeTranslations } from '~/core/apolloClient'
import { CurrencyEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingCurrentUsage } from '../../common/types'
import {
  BILLING_USAGE_EMPTY_STATE_TEST_ID,
  BILLING_USAGE_LINE_ROW_TEST_ID,
  BILLING_USAGE_LINES_TEST_ID,
  BILLING_USAGE_REFRESH_BUTTON_TEST_ID,
  BILLING_USAGE_TOTAL_TEST_ID,
  UsageCurrentUsageBlock,
} from '../UsageCurrentUsageBlock'

const mockGetBillingCurrentUsage = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingCurrentUsage: (...args: unknown[]) => mockGetBillingCurrentUsage(...args),
}))

const PERIOD = { from_datetime: '2026-11-11T00:00:00Z', to_datetime: '2026-12-10T23:59:59Z' }

const USAGE: BillingCurrentUsage = {
  plan_name: 'Lago Cloud',
  currency: CurrencyEnum.Usd,
  amount_cents: 12903,
  ...PERIOD,
  lines: [
    { name: 'Seats', unit: 'unit', units: '1.0', amount_cents: 0, ...PERIOD },
    { name: 'Volume', unit: 'usd', units: '18432.55', amount_cents: 12903, ...PERIOD },
    {
      name: 'Requests',
      unit: 'event',
      units: '1284311.0',
      amount_cents: 0,
      from_datetime: '2026-11-20T00:00:00Z',
      to_datetime: '2026-12-10T23:59:59Z',
    },
  ],
}

const NO_CONTRACT_USAGE: BillingCurrentUsage = {
  plan_name: null,
  currency: null,
  amount_cents: 0,
  from_datetime: null,
  to_datetime: null,
  lines: [],
}

describe('UsageCurrentUsageBlock', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN usage lines', () => {
    beforeEach(() => {
      mockGetBillingCurrentUsage.mockResolvedValue(USAGE)
    })

    it('THEN should show the gross total with its period and the credits note', async () => {
      render(<UsageCurrentUsageBlock />)

      expect(await screen.findByTestId(BILLING_USAGE_TOTAL_TEST_ID)).toHaveTextContent(
        'Total current usageFrom Nov 11, 2026 to Dec 10, 2026$129.03Before credits and taxes, which apply on your invoice',
      )
      expect(mockGetBillingCurrentUsage).toHaveBeenCalledWith('production-id')
    })

    it('THEN should list one row per line under the plan name, with its period, quantity and amount', async () => {
      render(<UsageCurrentUsageBlock />)

      const rows = await screen.findAllByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)

      expect(screen.getByTestId(BILLING_USAGE_LINES_TEST_ID)).toHaveTextContent(
        /^Lago CloudQuantityAmount/,
      )
      expect(rows.map((row) => row.textContent)).toEqual([
        'SeatsFrom Nov 11, 2026 to Dec 10, 20261.00 unit$0.00',
        'VolumeFrom Nov 11, 2026 to Dec 10, 202618,432.55 USD$129.03',
        'RequestsFrom Nov 20, 2026 to Dec 10, 20261,284,311 events$0.00',
      ])
    })

    it('WHEN clicking Refresh THEN should load the usage again', async () => {
      render(<UsageCurrentUsageBlock />)

      await screen.findByTestId(BILLING_USAGE_TOTAL_TEST_ID)
      mockGetBillingCurrentUsage.mockResolvedValue({ ...USAGE, amount_cents: 13000 })

      await userEvent.click(screen.getByTestId(BILLING_USAGE_REFRESH_BUTTON_TEST_ID))

      await waitFor(() =>
        expect(screen.getByTestId(BILLING_USAGE_TOTAL_TEST_ID)).toHaveTextContent('$130.00'),
      )
      expect(mockGetBillingCurrentUsage).toHaveBeenCalledTimes(2)
    })
  })

  describe('GIVEN usage lines at zero, before usage reaches the billing account', () => {
    it('THEN should show the lines, not the empty state', async () => {
      mockGetBillingCurrentUsage.mockResolvedValue({
        ...USAGE,
        amount_cents: 0,
        lines: USAGE.lines.map((line) => ({ ...line, units: '0.0', amount_cents: 0 })),
      })

      render(<UsageCurrentUsageBlock />)

      expect(await screen.findAllByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)).toHaveLength(3)
      expect(screen.queryByTestId(BILLING_USAGE_EMPTY_STATE_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN no usage line', () => {
    it('THEN should show the empty state, without a total', async () => {
      mockGetBillingCurrentUsage.mockResolvedValue(NO_CONTRACT_USAGE)

      render(<UsageCurrentUsageBlock />)

      expect(await screen.findByTestId(BILLING_USAGE_EMPTY_STATE_TEST_ID)).toHaveTextContent(
        'No usage yet',
      )
      expect(screen.queryByTestId(BILLING_USAGE_TOTAL_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the usage fails to load', () => {
    it('THEN should show the block error, and the usage after a retry', async () => {
      mockGetBillingCurrentUsage
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce(USAGE)

      render(<UsageCurrentUsageBlock />)

      await userEvent.click(await screen.findByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID))

      expect(await screen.findAllByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)).toHaveLength(3)
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
