import { screen } from '@testing-library/react'

import { initializeTranslations } from '~/core/apolloClient'
import { CurrencyEnum, TimezoneEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import { BILLING_BLOCK_ERROR_TEST_ID } from '../../common/BillingBlock'
import { BillingCurrentUsage } from '../../common/types'
import {
  BILLING_USAGE_EMPTY_STATE_TEST_ID,
  BILLING_USAGE_LINE_ROW_TEST_ID,
  BILLING_USAGE_LINES_TEST_ID,
  BILLING_USAGE_TOTAL_TEST_ID,
  UsageCurrentUsageBlock,
} from '../UsageCurrentUsageBlock'

const mockGetBillingCurrentUsage = jest.fn()

const mockOrganizationInfos: { organization: { id: string }; timezone?: TimezoneEnum } = {
  organization: { id: 'production-id' },
}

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
  })

  // The billing customer's windows are UTC days: billing-accounts sets no timezone on it.
  describe('GIVEN an organization in Europe/Paris', () => {
    afterEach(() => {
      mockOrganizationInfos.timezone = undefined
    })

    it('THEN should show the UTC days of the periods, not its own', async () => {
      mockOrganizationInfos.timezone = TimezoneEnum.TzEuropeParis
      mockGetBillingCurrentUsage.mockResolvedValue({ ...USAGE, lines: [USAGE.lines[0]] })

      render(<UsageCurrentUsageBlock />)

      expect(await screen.findByTestId(BILLING_USAGE_TOTAL_TEST_ID)).toHaveTextContent(
        'From Nov 11, 2026 to Dec 10, 2026',
      )
      expect(screen.getByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)).toHaveTextContent(
        'SeatsFrom Nov 11, 2026 to Dec 10, 2026',
      )
    })
  })

  describe('GIVEN a usage line without a period', () => {
    it('THEN should show the line without a period', async () => {
      mockGetBillingCurrentUsage.mockResolvedValue({
        ...USAGE,
        lines: [{ ...USAGE.lines[0], from_datetime: null, to_datetime: null }],
      })

      render(<UsageCurrentUsageBlock />)

      expect(await screen.findByTestId(BILLING_USAGE_LINE_ROW_TEST_ID)).toHaveTextContent(
        /^Seats1\.00 unit/,
      )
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

  describe('GIVEN usage lines without a currency', () => {
    it('THEN should show the empty state, not a bare header', async () => {
      mockGetBillingCurrentUsage.mockResolvedValue({ ...USAGE, currency: null })

      render(<UsageCurrentUsageBlock />)

      expect(await screen.findByTestId(BILLING_USAGE_EMPTY_STATE_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_USAGE_LINES_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
