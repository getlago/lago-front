import { fireEvent, render, screen } from '@testing-library/react'

import {
  GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID,
  GENERIC_PLACEHOLDER_TITLE_TEST_ID,
} from '~/components/designSystem/GenericPlaceholder'
import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import { CreditAllocationForSectionFragment } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import {
  buildBillingCycleAllocation,
  buildOngoingBalanceAllocation,
  CONTRACT_WALLET,
  PLAN_WALLET,
} from './fixtures'

import {
  CREDIT_ALLOCATIONS_CREATE_TEST_ID,
  CREDIT_ALLOCATIONS_DELETE_ACTION_TEST_ID,
  CREDIT_ALLOCATIONS_EDIT_ACTION_TEST_ID,
  CreditAllocationsSection,
} from '../CreditAllocationsSection'
import { CreditAllocationWallet } from '../types'

const mockOpenDrawer = jest.fn()
const mockOpenDeleteDialog = jest.fn()
let mockCollection: CreditAllocationForSectionFragment[] = []

jest.mock('../drawer/useCreditAllocationDrawer', () => ({
  useCreditAllocationDrawer: () => ({ openDrawer: mockOpenDrawer }),
}))

jest.mock('../useDeleteCreditAllocationDialog', () => ({
  useDeleteCreditAllocationDialog: () => ({
    openDeleteCreditAllocationDialog: mockOpenDeleteDialog,
  }),
}))

const mockBuildResult = (field: string, skip: boolean): object => ({
  loading: false,
  error: undefined,
  data: skip
    ? undefined
    : {
        [field]: {
          collection: mockCollection,
          metadata: { currentPage: 1, totalPages: 1, totalCount: mockCollection.length },
        },
      },
})

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetPlanWalletCreditAllocationsForSectionQuery: ({ skip }: { skip: boolean }) =>
    mockBuildResult('planWalletCreditAllocations', skip),
  useGetContractWalletCreditAllocationsForSectionQuery: ({ skip }: { skip: boolean }) =>
    mockBuildResult('contractWalletCreditAllocations', skip),
}))

const renderSection = (wallet: CreditAllocationWallet, canEdit = true): void => {
  render(<CreditAllocationsSection wallet={wallet} canEdit={canEdit} />, {
    wrapper: AllTheProviders,
  })
}

describe('CreditAllocationsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCollection = [buildBillingCycleAllocation(), buildOngoingBalanceAllocation()]
  })

  describe.each([
    { wallet: PLAN_WALLET, basePath: '/plan-pricing/plan-1/wallets/wallet-1' },
    { wallet: CONTRACT_WALLET, basePath: '/contracts/contract-1/wallets/wallet-1' },
  ])('GIVEN a $wallet.owner wallet with allocations', ({ wallet, basePath }) => {
    it('THEN should list code, trigger and priority, each row linking to its details', async () => {
      renderSection(wallet)

      expect(await screen.findByText('monthly_grant')).toBeInTheDocument()
      expect(screen.getByText('low_balance')).toBeInTheDocument()
      expect(screen.getByText('Billing cycle')).toBeInTheDocument()
      expect(screen.getByText('Ongoing balance')).toBeInTheDocument()
      expect(screen.getAllByText('10')).toHaveLength(2)
      expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
        `${basePath}/credit-allocations/allocation-1`,
        `${basePath}/credit-allocations/allocation-2`,
      ])
    })

    it('WHEN create then edit are used THEN should open the drawer on that wallet', async () => {
      renderSection(wallet)
      await screen.findByText('monthly_grant')

      fireEvent.click(screen.getByTestId(CREDIT_ALLOCATIONS_CREATE_TEST_ID))
      expect(mockOpenDrawer).toHaveBeenLastCalledWith({ wallet })

      fireEvent.click(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)[0])
      fireEvent.click(screen.getByTestId(CREDIT_ALLOCATIONS_EDIT_ACTION_TEST_ID))
      expect(mockOpenDrawer).toHaveBeenLastCalledWith({ wallet, allocation: mockCollection[0] })
    })

    it('WHEN delete is used THEN should open the dialog for that owner', async () => {
      renderSection(wallet)
      await screen.findByText('monthly_grant')

      fireEvent.click(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)[0])
      fireEvent.click(screen.getByTestId(CREDIT_ALLOCATIONS_DELETE_ACTION_TEST_ID))
      expect(mockOpenDeleteDialog).toHaveBeenCalledWith({
        owner: wallet.owner,
        id: 'allocation-1',
      })
    })
  })

  describe('GIVEN the wallet cannot be edited', () => {
    it('THEN should offer neither create nor row actions', async () => {
      renderSection(PLAN_WALLET, false)
      await screen.findByText('monthly_grant')

      expect(screen.queryByTestId(CREDIT_ALLOCATIONS_CREATE_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(OPEN_ACTION_BUTTON_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN no allocation', () => {
    it.each([
      [PLAN_WALLET, 'Allocations defined on this plan will appear here.'],
      [CONTRACT_WALLET, 'Allocations defined on this contract will appear here.'],
    ])('WHEN the wallet is %j THEN should name its owner', async (wallet, subtitle) => {
      mockCollection = []

      renderSection(wallet)

      expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID)).toHaveTextContent(
        'No credit allocations have been added yet',
      )
      expect(screen.getByTestId(GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID)).toHaveTextContent(subtitle)
    })
  })
})
