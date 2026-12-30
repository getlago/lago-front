import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DocumentNode } from 'graphql'

import {
  GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID,
  GENERIC_PLACEHOLDER_TITLE_TEST_ID,
} from '~/components/designSystem/GenericPlaceholder'
import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import {
  GetContractWalletAlertsForSectionDocument,
  GetPlanWalletAlertsForSectionDocument,
  WalletAlertForSectionFragment,
  WalletAlertTypeEnum,
} from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { buildWalletAlert, CONTRACT_WALLET, PLAN_WALLET } from './fixtures'

import { WalletAlertWallet } from '../types'
import {
  WALLET_ALERTS_CREATE_TEST_ID,
  WALLET_ALERTS_DELETE_ACTION_TEST_ID,
  WALLET_ALERTS_EDIT_ACTION_TEST_ID,
  WalletAlertsSection,
} from '../WalletAlertsSection'

const mockOpenDrawer = jest.fn()
const mockOpenDeleteDialog = jest.fn()

jest.mock('../drawer/useWalletAlertDrawer', () => ({
  useWalletAlertDrawer: () => ({ openDrawer: mockOpenDrawer }),
}))

jest.mock('~/components/alerts/DeleteAlertDialog', () => ({
  useDeleteAlertDialog: () => ({ openDeleteAlertDialog: mockOpenDeleteDialog }),
}))

const BALANCE_ALERT = buildWalletAlert({ alertType: WalletAlertTypeEnum.Balance })
const ONGOING_ALERT = buildWalletAlert({
  id: 'alert-2',
  name: null,
  code: 'ongoing',
  alertType: WalletAlertTypeEnum.OngoingBalance,
})

type Owner = WalletAlertWallet['owner']

const LIST_QUERIES: Record<Owner, { query: DocumentNode; field: string; idVariable: string }> = {
  plan: {
    query: GetPlanWalletAlertsForSectionDocument,
    field: 'planWalletAlerts',
    idVariable: 'planWalletId',
  },
  contract: {
    query: GetContractWalletAlertsForSectionDocument,
    field: 'contractWalletAlerts',
    idVariable: 'contractWalletId',
  },
}

const renderSection = (
  wallet: WalletAlertWallet,
  collection: WalletAlertForSectionFragment[],
  { canEdit = true }: { canEdit?: boolean } = {},
): void => {
  const { query, field, idVariable } = LIST_QUERIES[wallet.owner]
  const mocks: TestMocksType = [
    {
      request: { query, variables: { [idVariable]: 'wallet-1' } },
      result: {
        data: {
          [field]: {
            __typename: 'WalletAlertCollection',
            collection,
          },
        },
      },
    },
  ]

  render(
    <AllTheProviders forceTypenames mocks={mocks}>
      <WalletAlertsSection wallet={wallet} canEdit={canEdit} />
    </AllTheProviders>,
  )
}

describe('WalletAlertsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe.each([
    {
      wallet: PLAN_WALLET,
      basePath: '/plan-pricing/plan-1/wallets/wallet-1',
      alertKind: 'planWallet',
    },
    {
      wallet: CONTRACT_WALLET,
      basePath: '/contracts/contract-1/wallets/wallet-1',
      alertKind: 'contractWallet',
    },
  ])('GIVEN a $wallet.owner wallet', ({ wallet, basePath, alertKind }) => {
    it('WHEN both types exist THEN should list them and disable the creation', async () => {
      renderSection(wallet, [BALANCE_ALERT, ONGOING_ALERT])

      expect(await screen.findByText('Low balance')).toBeInTheDocument()
      expect(screen.getByText('low_balance')).toBeInTheDocument()
      expect(screen.getByText('-')).toBeInTheDocument()
      expect(screen.getByText('Balance')).toBeInTheDocument()
      expect(screen.getByText('Ongoing balance')).toBeInTheDocument()
      expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
        `${basePath}/alerts/alert-1`,
        `${basePath}/alerts/alert-2`,
      ])
      expect(screen.getByTestId(WALLET_ALERTS_CREATE_TEST_ID)).toBeDisabled()
    })

    it('WHEN one type exists THEN create should open the drawer with that type used', async () => {
      renderSection(wallet, [ONGOING_ALERT])
      await screen.findByText('ongoing')

      fireEvent.click(screen.getByTestId(WALLET_ALERTS_CREATE_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledWith({
        wallet,
        usedAlertTypes: [WalletAlertTypeEnum.OngoingBalance],
      })
    })

    it('WHEN the row edit is used THEN should open the drawer on that alert', async () => {
      renderSection(wallet, [BALANCE_ALERT])
      await screen.findByText('Low balance')

      fireEvent.click(screen.getByTestId(OPEN_ACTION_BUTTON_TEST_ID))
      fireEvent.click(screen.getByTestId(WALLET_ALERTS_EDIT_ACTION_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledWith({
        wallet,
        alert: expect.objectContaining({ id: 'alert-1' }),
      })
    })

    it('WHEN the row delete is used THEN should open the dialog for that owner', async () => {
      renderSection(wallet, [BALANCE_ALERT])
      await screen.findByText('Low balance')

      fireEvent.click(screen.getByTestId(OPEN_ACTION_BUTTON_TEST_ID))
      fireEvent.click(screen.getByTestId(WALLET_ALERTS_DELETE_ACTION_TEST_ID))

      expect(mockOpenDeleteDialog).toHaveBeenCalledWith({ alertKind, id: 'alert-1' })
    })
  })

  describe('GIVEN the list is loading', () => {
    it('THEN should keep the creation disabled until it arrives', async () => {
      renderSection(PLAN_WALLET, [])

      expect(screen.getByTestId(WALLET_ALERTS_CREATE_TEST_ID)).toBeDisabled()
      await waitFor(() => expect(screen.getByTestId(WALLET_ALERTS_CREATE_TEST_ID)).toBeEnabled())
    })
  })

  describe('GIVEN the wallet cannot be edited', () => {
    it('THEN should offer neither create nor row actions', async () => {
      renderSection(CONTRACT_WALLET, [BALANCE_ALERT], { canEdit: false })
      await screen.findByText('Low balance')

      expect(screen.queryByTestId(WALLET_ALERTS_CREATE_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(OPEN_ACTION_BUTTON_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN no alert', () => {
    it.each([
      [PLAN_WALLET, 'Alerts defined on this plan will appear here.'],
      [CONTRACT_WALLET, 'Alerts defined on this contract will appear here.'],
    ])('WHEN the wallet is %j THEN should name its owner', async (wallet, subtitle) => {
      renderSection(wallet, [])

      expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID)).toHaveTextContent(
        'No alerts have been added yet',
      )
      expect(screen.getByTestId(GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID)).toHaveTextContent(subtitle)
    })
  })
})
