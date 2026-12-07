import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  ENTITY_SECTION_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { ContractStatusEnum, CurrencyEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingContract, BillingPlan } from '../../common/types'
import PlanDetails, {
  BILLING_PLAN_DETAILS_CONTRACT_ERROR_TEST_ID,
  BILLING_PLAN_DETAILS_CONTRACT_RETRY_BUTTON_TEST_ID,
} from '../PlanDetails'
import {
  BILLING_PRICES_BLOCK_TEST_ID,
  BILLING_PRICES_CATEGORY_TEST_ID,
  BILLING_PRICES_PRODUCT_ROW_TEST_ID,
} from '../PlanPricesBlock'

const mockGetBillingContract = jest.fn()
const mockGetBillingPlan = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingContract: (...args: unknown[]) => mockGetBillingContract(...args),
  getBillingPlan: (...args: unknown[]) => mockGetBillingPlan(...args),
}))

const CONTRACT: BillingContract = {
  status: ContractStatusEnum.Active,
  plan_name: 'Lago Cloud',
  started_at: '2026-09-11T00:00:00Z',
  ended_at: null,
}

const PLAN: BillingPlan = {
  categories: [
    {
      name: 'Platform',
      products: [
        {
          name: 'Seats',
          unit: 'unit',
          price: { rate_model: 'standard', currency: CurrencyEnum.Usd, amount: '0' },
          billing_interval_unit: 'month',
          billing_interval_count: 1,
        },
      ],
    },
    {
      name: 'Usage',
      products: [
        {
          name: 'Events',
          unit: 'event',
          price: {
            rate_model: 'graduated',
            currency: CurrencyEnum.Usd,
            graduated_ranges: [
              { to_value: '5000000', per_unit_amount: '0', flat_amount: '0' },
              { to_value: null, per_unit_amount: '0.005', flat_amount: '0' },
            ],
          },
          billing_interval_unit: 'month',
          billing_interval_count: 1,
        },
        {
          name: 'Payments',
          unit: 'usd',
          price: { rate_model: 'percentage', currency: CurrencyEnum.Usd, rate: '0.7' },
          billing_interval_unit: 'month',
          billing_interval_count: 1,
        },
      ],
    },
  ],
}

const renderPage = (): void => {
  render(
    <>
      <MainHeader />
      <PlanDetails />
    </>,
  )
}

const productRows = (): string[] =>
  screen.getAllByTestId(BILLING_PRICES_PRODUCT_ROW_TEST_ID).map((row) => row.textContent ?? '')

describe('PlanDetails', () => {
  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN a contract and its plan', () => {
    beforeEach(() => {
      mockGetBillingContract.mockResolvedValue(CONTRACT)
      mockGetBillingPlan.mockResolvedValue(PLAN)
    })

    it('THEN should title the page with the plan name and its status', async () => {
      renderPage()

      expect(await screen.findByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)).toHaveTextContent(
        'Lago Cloud',
      )
      expect(screen.getByTestId(ENTITY_SECTION_TEST_ID)).toHaveTextContent('Lago CloudActive')
    })

    it('THEN should list the prices by category, in the order of the plan', async () => {
      renderPage()

      await waitFor(() => expect(productRows()).toHaveLength(3))

      expect(
        screen.getAllByTestId(BILLING_PRICES_CATEGORY_TEST_ID).map((group) => group.textContent),
      ).toEqual(['Platform', 'Usage'])
      expect(productRows()).toEqual([
        'Seats$0Monthly',
        'Events5M events for free per month. Then $0.005/eventMonthly',
        'Payments0.7% of your billing volumeMonthly',
      ])
      expect(screen.getByTestId(BILLING_PRICES_BLOCK_TEST_ID)).toHaveTextContent('Prices')
    })
  })

  describe('GIVEN the contract fails to load', () => {
    it('THEN should keep the prices, and title the page after a retry', async () => {
      mockGetBillingContract
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce(CONTRACT)
      mockGetBillingPlan.mockResolvedValue(PLAN)

      renderPage()

      expect(
        await screen.findByTestId(BILLING_PLAN_DETAILS_CONTRACT_ERROR_TEST_ID),
      ).toBeInTheDocument()
      await waitFor(() => expect(productRows()).toHaveLength(3))

      await userEvent.click(screen.getByTestId(BILLING_PLAN_DETAILS_CONTRACT_RETRY_BUTTON_TEST_ID))

      await waitFor(() =>
        expect(screen.getByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)).toHaveTextContent(
          'Lago Cloud',
        ),
      )
      expect(
        screen.queryByTestId(BILLING_PLAN_DETAILS_CONTRACT_ERROR_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the plan fails to load', () => {
    it('THEN should show the block error, and the prices after a retry', async () => {
      mockGetBillingContract.mockResolvedValue(CONTRACT)
      mockGetBillingPlan.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce(PLAN)

      renderPage()

      await userEvent.click(await screen.findByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID))

      await waitFor(() => expect(productRows()).toHaveLength(3))
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
