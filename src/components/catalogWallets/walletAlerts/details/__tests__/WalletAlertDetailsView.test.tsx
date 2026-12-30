import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps } from 'react'

import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { BREADCRUMB_NAV_TEST_ID } from '~/components/MainHeader/Breadcrumb'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import { buildWalletAlert, CONTRACT_WALLET, PLAN_WALLET } from '../../__tests__/fixtures'
import {
  WALLET_ALERT_DETAILS_ACTIONS_TEST_ID,
  WALLET_ALERT_DETAILS_DELETE_TEST_ID,
  WALLET_ALERT_DETAILS_EDIT_TEST_ID,
  WalletAlertDetailsData,
  WalletAlertDetailsView,
} from '../WalletAlertDetailsView'
import {
  WALLET_ALERT_OVERVIEW_EDIT_TEST_ID,
  WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID,
} from '../WalletAlertOverview'

const mockOpenDrawer = jest.fn()
const mockOpenDeleteDialog = jest.fn()
const mockHasPermissions = jest.fn()

jest.mock('../../drawer/useWalletAlertDrawer', () => ({
  useWalletAlertDrawer: () => ({ openDrawer: mockOpenDrawer }),
}))
jest.mock('~/components/alerts/DeleteAlertDialog', () => ({
  useDeleteAlertDialog: () => ({ openDeleteAlertDialog: mockOpenDeleteDialog }),
}))
jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))
const buildData = (overrides: Partial<WalletAlertDetailsData> = {}): WalletAlertDetailsData => ({
  wallet: PLAN_WALLET,
  parentName: 'Startup plan',
  walletName: 'Prepaid credits',
  isReadOnly: false,
  alert: buildWalletAlert(),
  ...overrides,
})

const ViewWithHeader = (
  props: Partial<ComponentProps<typeof WalletAlertDetailsView>>,
): JSX.Element => (
  <>
    <MainHeader />
    <WalletAlertDetailsView
      owner={props.data?.wallet.owner ?? 'plan'}
      data={props.data}
      loading={props.loading ?? false}
      hasError={props.hasError ?? false}
    />
  </>
)

const renderView = (
  props: Partial<ComponentProps<typeof WalletAlertDetailsView>>,
): ReturnType<typeof render> => render(<ViewWithHeader {...props} />, { wrapper: AllTheProviders })

const grantPermissions = (granted: string[]): void => {
  mockHasPermissions.mockImplementation((permissions: string[]) =>
    permissions.every((permission) => granted.includes(permission)),
  )
}

const openActions = async (): Promise<void> => {
  await userEvent.click((await screen.findAllByTestId(WALLET_ALERT_DETAILS_ACTIONS_TEST_ID))[0])
}

const OWNERS = [
  {
    data: buildData(),
    permission: 'plansUpdate',
    rootPath: '/plan-pricing',
    parentPath: '/plan-pricing/plan-1/overview/wallets',
    walletPath: '/plan-pricing/plan-1/wallets/wallet-1',
    alertKind: 'planWallet',
  },
  {
    data: buildData({ wallet: CONTRACT_WALLET }),
    permission: 'contractsUpdate',
    rootPath: '/contracts',
    parentPath: '/contracts/contract-1/overview/wallets',
    walletPath: '/contracts/contract-1/wallets/wallet-1',
    alertKind: 'contractWallet',
  },
]

describe('WalletAlertDetailsView', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    grantPermissions(['plansUpdate', 'contractsUpdate'])
    window.history.pushState({}, '', '/')
  })

  describe('GIVEN no data', () => {
    it.each([
      ['loading', { loading: true }, 0],
      ['in error', { hasError: true }, 1],
    ])('WHEN it is %s THEN should render the placeholder accordingly', async (_, props, count) => {
      renderView(props)

      expect((await screen.findAllByTestId(BREADCRUMB_NAV_TEST_ID)).length).toBeGreaterThan(0)
      expect(screen.queryAllByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toHaveLength(count)
      expect(screen.queryByTestId(WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe.each(OWNERS)(
    'GIVEN an alert of a $data.wallet.owner wallet',
    ({ data, permission, rootPath, parentPath, walletPath, alertKind }) => {
      const sectionPath = `${walletPath}/overview/wallet-alerts`

      it('THEN should link the breadcrumb up to the wallet section', async () => {
        renderView({ data })

        await waitFor(() =>
          expect(
            within(screen.getAllByTestId(BREADCRUMB_NAV_TEST_ID)[0])
              .getAllByRole('link')
              .map((link) => link.getAttribute('href')),
          ).toEqual([rootPath, parentPath, sectionPath]),
        )
      })

      it('WHEN edit is used from both places THEN should open the drawer', async () => {
        renderView({ data })
        await openActions()
        await userEvent.click(screen.getByTestId(WALLET_ALERT_DETAILS_EDIT_TEST_ID))
        await userEvent.click(screen.getByTestId(WALLET_ALERT_OVERVIEW_EDIT_TEST_ID))

        expect(mockOpenDrawer).toHaveBeenCalledTimes(2)
        expect(mockOpenDrawer).toHaveBeenCalledWith({
          wallet: data.wallet,
          alert: data.alert,
        })
      })

      it('WHEN it is deleted THEN should go back to the wallet section', async () => {
        renderView({ data })
        await openActions()
        await userEvent.click(screen.getByTestId(WALLET_ALERT_DETAILS_DELETE_TEST_ID))

        expect(mockOpenDeleteDialog).toHaveBeenCalledWith({
          alertKind,
          id: 'alert-1',
          onDeleted: expect.any(Function),
        })

        mockOpenDeleteDialog.mock.calls[0][0].onDeleted()

        expect(testMockNavigateFn).toHaveBeenCalledWith(sectionPath)
      })

      it('WHEN the update permission is missing THEN should offer no edition', async () => {
        grantPermissions(
          ['plansUpdate', 'contractsUpdate'].filter((granted) => granted !== permission),
        )

        renderView({ data })
        await screen.findByTestId(WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID)

        expect(screen.queryByTestId(WALLET_ALERT_DETAILS_ACTIONS_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(WALLET_ALERT_OVERVIEW_EDIT_TEST_ID)).not.toBeInTheDocument()
      })
    },
  )

  describe('GIVEN a read only parent', () => {
    it('THEN should offer no edition', async () => {
      renderView({ data: buildData({ wallet: CONTRACT_WALLET, isReadOnly: true }) })
      await screen.findByTestId(WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID)

      expect(screen.queryByTestId(WALLET_ALERT_DETAILS_ACTIONS_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the alert is refetched with new values', () => {
    it('THEN the header edit action should open the drawer with them', async () => {
      const { rerender } = renderView({ data: buildData() })

      await screen.findAllByTestId(WALLET_ALERT_DETAILS_ACTIONS_TEST_ID)
      rerender(<ViewWithHeader data={buildData({ alert: buildWalletAlert({ thresholds: [] }) })} />)
      await openActions()
      await userEvent.click(screen.getByTestId(WALLET_ALERT_DETAILS_EDIT_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledWith(
        expect.objectContaining({ alert: expect.objectContaining({ thresholds: [] }) }),
      )
    })
  })
})
