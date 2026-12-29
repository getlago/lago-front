import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocumentNode } from 'graphql'

import {
  GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID,
  GENERIC_PLACEHOLDER_TITLE_TEST_ID,
} from '~/components/designSystem/GenericPlaceholder'
import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import {
  CreditAllocationForSectionFragment,
  GetContractWalletCreditAllocationsForSectionDocument,
  GetPlanWalletCreditAllocationsForSectionDocument,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn, TestMocksType } from '~/test-utils'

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
  CREDIT_ALLOCATIONS_SEARCH_INPUT_TEST_ID,
  CreditAllocationsSection,
} from '../CreditAllocationsSection'
import { CreditAllocationWallet } from '../types'

const mockOpenDrawer = jest.fn()
const mockOpenDeleteDialog = jest.fn()
const ALLOCATIONS = [buildBillingCycleAllocation(), buildOngoingBalanceAllocation()]

jest.mock('../drawer/useCreditAllocationDrawer', () => ({
  useCreditAllocationDrawer: () => ({ openDrawer: mockOpenDrawer }),
}))

jest.mock('../useDeleteCreditAllocationDialog', () => ({
  useDeleteCreditAllocationDialog: () => ({
    openDeleteCreditAllocationDialog: mockOpenDeleteDialog,
  }),
}))

type Owner = CreditAllocationWallet['owner']

const LIST_QUERIES: Record<Owner, { query: DocumentNode; field: string; idVariable: string }> = {
  plan: {
    query: GetPlanWalletCreditAllocationsForSectionDocument,
    field: 'planWalletCreditAllocations',
    idVariable: 'planWalletId',
  },
  contract: {
    query: GetContractWalletCreditAllocationsForSectionDocument,
    field: 'contractWalletCreditAllocations',
    idVariable: 'contractWalletId',
  },
}

const buildListMock = (
  owner: Owner,
  collection: CreditAllocationForSectionFragment[],
  { page = 1, searchTerm }: { page?: number; searchTerm?: string } = {},
): TestMocksType[number] => {
  const { query, field, idVariable } = LIST_QUERIES[owner]

  return {
    request: {
      query,
      variables: { [idVariable]: 'wallet-1', page, limit: 20, ...(searchTerm && { searchTerm }) },
    },
    result: {
      data: {
        [field]: {
          __typename: 'WalletCreditAllocationCollection',
          collection,
          metadata: {
            __typename: 'CollectionMetadata',
            currentPage: page,
            totalPages: 1,
            totalCount: collection.length,
          },
        },
      },
    },
  }
}

const renderSection = (
  wallet: CreditAllocationWallet,
  {
    canEdit = true,
    mocks = [buildListMock(wallet.owner, ALLOCATIONS)],
  }: { canEdit?: boolean; mocks?: TestMocksType } = {},
): void => {
  render(
    <AllTheProviders forceTypenames mocks={mocks}>
      <CreditAllocationsSection wallet={wallet} canEdit={canEdit} />
    </AllTheProviders>,
  )
}

const typeSearch = async (value: string): Promise<void> => {
  const input = screen
    .getByTestId(CREDIT_ALLOCATIONS_SEARCH_INPUT_TEST_ID)
    .querySelector('input') as HTMLInputElement

  await userEvent.setup({ pointerEventsCheck: 0 }).type(input, value)
}

describe('CreditAllocationsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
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
      expect(mockOpenDrawer).toHaveBeenLastCalledWith({
        wallet,
        allocation: expect.objectContaining({ id: 'allocation-1', code: 'monthly_grant' }),
      })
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

    it('WHEN a search term is typed THEN should reset the page and list only the matches', async () => {
      renderSection(wallet, {
        mocks: [
          buildListMock(wallet.owner, ALLOCATIONS),
          buildListMock(wallet.owner, [ALLOCATIONS[1]], { searchTerm: 'low' }),
        ],
      })
      await screen.findByText('monthly_grant')

      await typeSearch('low')

      expect(testMockNavigateFn).toHaveBeenCalledWith({ search: '' }, { replace: true })
      await waitFor(() => expect(screen.queryByText('monthly_grant')).not.toBeInTheDocument(), {
        timeout: 3000,
      })
      expect(await screen.findByText('low_balance', {}, { timeout: 3000 })).toBeInTheDocument()
    })

    it('WHEN nothing matches the search THEN should say so instead of the empty state', async () => {
      renderSection(wallet, {
        mocks: [
          buildListMock(wallet.owner, ALLOCATIONS),
          buildListMock(wallet.owner, [], { searchTerm: 'unknown' }),
        ],
      })
      await screen.findByText('monthly_grant')

      await typeSearch('unknown')

      expect(
        await screen.findByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID, {}, { timeout: 3000 }),
      ).toHaveTextContent('No credit allocations found')
    })
  })

  describe('GIVEN the wallet cannot be edited', () => {
    it('THEN should offer neither create nor row actions', async () => {
      renderSection(PLAN_WALLET, { canEdit: false })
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
      renderSection(wallet, { mocks: [buildListMock(wallet.owner, [])] })

      expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID)).toHaveTextContent(
        'No credit allocations have been added yet',
      )
      expect(screen.getByTestId(GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID)).toHaveTextContent(subtitle)
    })
  })
})
