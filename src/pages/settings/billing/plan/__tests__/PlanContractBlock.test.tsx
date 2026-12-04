import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import { BILLING_PLAN_DETAILS_ROUTE } from '~/core/router'
import { ContractStatusEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingContract } from '../../common/types'
import {
  BILLING_PLAN_CONTRACT_EMPTY_STATE_TEST_ID,
  BILLING_PLAN_CONTRACT_ROW_TEST_ID,
  BILLING_PLAN_CONTRACT_STATUS_TEST_ID,
  BILLING_PLAN_VIEW_DETAILS_ACTION_TEST_ID,
  PlanContractBlock,
} from '../PlanContractBlock'

const mockGetBillingContract = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingContract: (...args: unknown[]) => mockGetBillingContract(...args),
}))

const ACTIVE_CONTRACT: BillingContract = {
  status: ContractStatusEnum.Active,
  planName: 'Lago Cloud',
  startedAt: '2026-09-11T00:00:00Z',
  endedAt: null,
}

const contractRow = async (): Promise<HTMLElement> =>
  screen.findByTestId(BILLING_PLAN_CONTRACT_ROW_TEST_ID)

describe('PlanContractBlock', () => {
  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN an active contract', () => {
    beforeEach(() => {
      mockGetBillingContract.mockResolvedValue(ACTIVE_CONTRACT)
    })

    it('THEN should show its status, plan name and start date, without an end date', async () => {
      render(<PlanContractBlock />)

      const row = await contractRow()

      expect(mockGetBillingContract).toHaveBeenCalledWith('production-id')
      expect(within(row).getByTestId(BILLING_PLAN_CONTRACT_STATUS_TEST_ID)).toHaveTextContent(
        'Active',
      )
      // Status, then plan name, then start date: no end date follows.
      expect(row).toHaveTextContent(/^ActiveLago CloudSep 11, 2026$/)
    })

    it('WHEN opening its menu THEN should only offer View plan details, to the details page', async () => {
      render(<PlanContractBlock />)

      await userEvent.click(within(await contractRow()).getByTestId(OPEN_ACTION_BUTTON_TEST_ID))

      const viewDetails = screen.getByTestId(BILLING_PLAN_VIEW_DETAILS_ACTION_TEST_ID)
      const link = viewDetails.closest('a')

      expect(viewDetails).toHaveTextContent('View plan details')
      expect(link).toHaveAttribute('href', BILLING_PLAN_DETAILS_ROUTE)
      // The menu lists its items side by side: the link is its only one.
      expect(link?.parentElement?.children).toHaveLength(1)
    })
  })

  describe('GIVEN a terminated contract', () => {
    it('THEN should show its end date', async () => {
      mockGetBillingContract.mockResolvedValue({
        ...ACTIVE_CONTRACT,
        status: ContractStatusEnum.Terminated,
        endedAt: '2026-11-30T00:00:00Z',
      })

      render(<PlanContractBlock />)

      const row = await contractRow()

      expect(within(row).getByTestId(BILLING_PLAN_CONTRACT_STATUS_TEST_ID)).toHaveTextContent(
        'Terminated',
      )
      expect(row).toHaveTextContent('Nov 30, 2026')
    })
  })

  describe('GIVEN no contract yet', () => {
    it('THEN should show the empty state', async () => {
      mockGetBillingContract.mockResolvedValue(null)

      render(<PlanContractBlock />)

      expect(
        await screen.findByTestId(BILLING_PLAN_CONTRACT_EMPTY_STATE_TEST_ID),
      ).toHaveTextContent('No plan yet')
      expect(screen.queryByTestId(BILLING_PLAN_CONTRACT_ROW_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the contract fails to load', () => {
    it('THEN should show the block error, and the contract after a retry', async () => {
      mockGetBillingContract
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce(ACTIVE_CONTRACT)

      render(<PlanContractBlock />)

      await userEvent.click(await screen.findByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID))

      await waitFor(() =>
        expect(screen.getByTestId(BILLING_PLAN_CONTRACT_ROW_TEST_ID)).toHaveTextContent(
          'Lago Cloud',
        ),
      )
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
