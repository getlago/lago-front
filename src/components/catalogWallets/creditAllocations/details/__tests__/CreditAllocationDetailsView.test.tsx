import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps } from 'react'

import { WalletActivityLogs } from '~/components/catalogWallets/details/WalletActivityLogs'
import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { BREADCRUMB_NAV_TEST_ID } from '~/components/MainHeader/Breadcrumb'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { ResourceTypeEnum } from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import {
  buildBillingCycleAllocation,
  buildRateCard,
  CONTRACT_WALLET,
  PLAN_WALLET,
} from '../../__tests__/fixtures'
import {
  CREDIT_ALLOCATION_DETAILS_ACTIONS_TEST_ID,
  CREDIT_ALLOCATION_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID,
  CREDIT_ALLOCATION_DETAILS_DELETE_TEST_ID,
  CREDIT_ALLOCATION_DETAILS_EDIT_TEST_ID,
  CREDIT_ALLOCATION_DETAILS_OVERVIEW_TAB_TEST_ID,
  CreditAllocationDetailsData,
  CreditAllocationDetailsView,
} from '../CreditAllocationDetailsView'
import {
  CREDIT_ALLOCATION_OVERVIEW_EDIT_TEST_ID,
  CREDIT_ALLOCATION_OVERVIEW_TEST_ID,
} from '../CreditAllocationOverview'

const mockOpenDrawer = jest.fn()
const mockOpenDeleteDialog = jest.fn()
const mockHasPermissions = jest.fn()
const mockLogs = jest.fn<null, [ComponentProps<typeof WalletActivityLogs>]>(() => null)
let mockIsPremium = true

jest.mock('../../drawer/useCreditAllocationDrawer', () => ({
  useCreditAllocationDrawer: () => ({ openDrawer: mockOpenDrawer }),
}))
jest.mock('../../useDeleteCreditAllocationDialog', () => ({
  useDeleteCreditAllocationDialog: () => ({
    openDeleteCreditAllocationDialog: mockOpenDeleteDialog,
  }),
}))
jest.mock('~/components/catalogWallets/details/WalletActivityLogs', () => ({
  WalletActivityLogs: (props: ComponentProps<typeof WalletActivityLogs>) => mockLogs(props),
}))
jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))
jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium }),
}))

const buildData = (
  overrides: Partial<CreditAllocationDetailsData> = {},
): CreditAllocationDetailsData => ({
  wallet: PLAN_WALLET,
  parentName: 'Startup plan',
  walletName: 'Prepaid credits',
  isReadOnly: false,
  allocation: buildBillingCycleAllocation(),
  appliedRateCards: [buildRateCard()],
  ...overrides,
})

const ViewWithHeader = (
  props: Partial<ComponentProps<typeof CreditAllocationDetailsView>>,
): JSX.Element => (
  <>
    <MainHeader />
    <CreditAllocationDetailsView
      owner={props.data?.wallet.owner ?? 'plan'}
      data={props.data}
      loading={props.loading ?? false}
      hasError={props.hasError ?? false}
    />
  </>
)

const renderView = (
  props: Partial<ComponentProps<typeof CreditAllocationDetailsView>>,
): ReturnType<typeof render> => render(<ViewWithHeader {...props} />, { wrapper: AllTheProviders })

const grantPermissions = (granted: string[]): void => {
  mockHasPermissions.mockImplementation((permissions: string[]) =>
    permissions.every((permission) => granted.includes(permission)),
  )
}

const openActions = async (): Promise<void> => {
  await userEvent.click(
    (await screen.findAllByTestId(CREDIT_ALLOCATION_DETAILS_ACTIONS_TEST_ID))[0],
  )
}

const OWNERS = [
  {
    data: buildData(),
    permission: 'plansUpdate',
    rootPath: '/plan-pricing',
    parentPath: '/plan-pricing/plan-1/overview/wallets',
    walletPath: '/plan-pricing/plan-1/wallets/wallet-1',
    resourceType: ResourceTypeEnum.PlanWalletCreditAllocation,
  },
  {
    data: buildData({ wallet: CONTRACT_WALLET }),
    permission: 'contractsUpdate',
    rootPath: '/contracts',
    parentPath: '/contracts/contract-1/overview/wallets',
    walletPath: '/contracts/contract-1/wallets/wallet-1',
    resourceType: ResourceTypeEnum.ContractWalletCreditAllocation,
  },
]

describe('CreditAllocationDetailsView', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockIsPremium = true
    grantPermissions(['plansUpdate', 'contractsUpdate', 'auditLogsView'])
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
      expect(screen.queryByTestId(CREDIT_ALLOCATION_OVERVIEW_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe.each(OWNERS)(
    'GIVEN an allocation of a $data.wallet.owner wallet',
    ({ data, permission, rootPath, parentPath, walletPath, resourceType }) => {
      const sectionPath = `${walletPath}/overview/credit-allocation`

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
        await userEvent.click(screen.getByTestId(CREDIT_ALLOCATION_DETAILS_EDIT_TEST_ID))
        await userEvent.click(screen.getByTestId(CREDIT_ALLOCATION_OVERVIEW_EDIT_TEST_ID))

        expect(mockOpenDrawer).toHaveBeenCalledTimes(2)
        expect(mockOpenDrawer).toHaveBeenCalledWith({
          wallet: data.wallet,
          allocation: data.allocation,
        })
      })

      it('WHEN it is deleted THEN should go back to the wallet section', async () => {
        renderView({ data })
        await openActions()
        await userEvent.click(screen.getByTestId(CREDIT_ALLOCATION_DETAILS_DELETE_TEST_ID))

        expect(mockOpenDeleteDialog).toHaveBeenCalledWith({
          owner: data.wallet.owner,
          id: 'allocation-1',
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
        await screen.findByTestId(CREDIT_ALLOCATION_OVERVIEW_TEST_ID)

        expect(
          screen.queryByTestId(CREDIT_ALLOCATION_DETAILS_ACTIONS_TEST_ID),
        ).not.toBeInTheDocument()
        expect(
          screen.queryByTestId(CREDIT_ALLOCATION_OVERVIEW_EDIT_TEST_ID),
        ).not.toBeInTheDocument()
      })

      it('WHEN the URL is the activity logs tab THEN should scope them to the allocation', async () => {
        window.history.pushState(
          {},
          '',
          `${walletPath}/credit-allocations/allocation-1/activity-logs`,
        )

        renderView({ data })

        await waitFor(() =>
          expect(mockLogs).toHaveBeenCalledWith({
            resourceType,
            resourceId: 'allocation-1',
            subtitle: expect.any(String),
          }),
        )
      })
    },
  )

  describe('GIVEN a read only parent', () => {
    it('THEN should offer no edition', async () => {
      renderView({ data: buildData({ wallet: CONTRACT_WALLET, isReadOnly: true }) })
      await screen.findByTestId(CREDIT_ALLOCATION_OVERVIEW_TEST_ID)

      expect(
        screen.queryByTestId(CREDIT_ALLOCATION_DETAILS_ACTIONS_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the allocation is refetched with new values', () => {
    it('THEN the header edit action should open the drawer with them', async () => {
      const { rerender } = renderView({ data: buildData() })

      await screen.findAllByTestId(CREDIT_ALLOCATION_DETAILS_ACTIONS_TEST_ID)
      rerender(
        <ViewWithHeader
          data={buildData({ allocation: buildBillingCycleAllocation({ priority: 2 }) })}
        />,
      )
      await openActions()
      await userEvent.click(screen.getByTestId(CREDIT_ALLOCATION_DETAILS_EDIT_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledWith(
        expect.objectContaining({ allocation: expect.objectContaining({ priority: 2 }) }),
      )
    })
  })

  describe('GIVEN activity logs are not available', () => {
    it.each([
      [false, ['auditLogsView']],
      [true, []],
    ])('WHEN premium is %s with %j THEN should hide the tab', async (isPremium, granted) => {
      mockIsPremium = isPremium
      grantPermissions(granted)

      renderView({ data: buildData() })

      expect(
        await screen.findByTestId(CREDIT_ALLOCATION_DETAILS_OVERVIEW_TAB_TEST_ID),
      ).toBeInTheDocument()
      expect(
        screen.queryByTestId(CREDIT_ALLOCATION_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })
})
