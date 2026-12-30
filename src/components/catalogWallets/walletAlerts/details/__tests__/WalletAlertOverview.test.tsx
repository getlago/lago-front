import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { CurrencyEnum, WalletAlertTypeEnum } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { buildThreshold, buildWalletAlert } from '../../__tests__/fixtures'
import {
  WALLET_ALERT_OVERVIEW_EDIT_TEST_ID,
  WALLET_ALERT_OVERVIEW_RECURRING_TEST_ID,
  WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID,
  WalletAlertOverview,
} from '../WalletAlertOverview'

const renderOverview = (
  alert = buildWalletAlert(),
  onEdit?: () => void,
): ReturnType<typeof render> =>
  render(<WalletAlertOverview alert={alert} currency={CurrencyEnum.Usd} onEdit={onEdit} />, {
    wrapper: AllTheProviders,
  })

const getRows = (testId: string): string[][] =>
  within(screen.getByTestId(testId))
    .getAllByRole('row')
    .map((row) =>
      within(row)
        .queryAllByRole('cell')
        .map((cell) => cell.textContent ?? ''),
    )
    .filter((cells) => cells.length)

describe('WalletAlertOverview', () => {
  describe('GIVEN an alert with one-time and recurring thresholds', () => {
    it('THEN should list one-time amounts highest first and the recurring one apart', async () => {
      renderOverview()
      await screen.findByText('Then every drop of')

      expect(getRows(WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID)).toEqual([
        ['When balance drops to', '$50.00', 'soft', 'True'],
        ['Then', '$10.00', 'hard', 'False'],
      ])
      expect(getRows(WALLET_ALERT_OVERVIEW_RECURRING_TEST_ID)).toEqual([
        ['Then every drop of', '$5.00', '-', 'False'],
      ])
      expect(
        within(screen.getByTestId(WALLET_ALERT_OVERVIEW_RECURRING_TEST_ID)).queryByRole(
          'columnheader',
        ),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN only a recurring threshold', () => {
    it('THEN should give its table the header', async () => {
      renderOverview(
        buildWalletAlert({
          alertType: WalletAlertTypeEnum.OngoingBalance,
          thresholds: [buildThreshold({ recurring: true })],
        }),
      )

      expect(screen.queryByTestId(WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID)).not.toBeInTheDocument()
      expect(screen.getAllByRole('columnheader')).toHaveLength(4)
      expect(await screen.findByText('Ongoing balance')).toBeInTheDocument()
    })
  })

  describe('GIVEN no recurring threshold', () => {
    it('THEN should render one table only', () => {
      renderOverview(buildWalletAlert({ thresholds: [buildThreshold()] }))

      expect(screen.getAllByRole('table')).toHaveLength(1)
    })
  })

  describe('GIVEN the edit action', () => {
    it('WHEN it is allowed THEN should call it', async () => {
      const onEdit = jest.fn()

      renderOverview(buildWalletAlert(), onEdit)
      await userEvent.click(screen.getByTestId(WALLET_ALERT_OVERVIEW_EDIT_TEST_ID))

      expect(onEdit).toHaveBeenCalledTimes(1)
    })

    it('WHEN it is not allowed THEN should be hidden', () => {
      renderOverview()

      expect(screen.queryByTestId(WALLET_ALERT_OVERVIEW_EDIT_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
