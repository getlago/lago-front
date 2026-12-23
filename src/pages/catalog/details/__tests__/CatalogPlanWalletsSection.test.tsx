import NiceModal from '@ebay/nice-modal-react'
import { fireEvent, render, RenderResult, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import CentralizedDialog from '~/components/dialogs/CentralizedDialog'
import { CENTRALIZED_DIALOG_NAME } from '~/components/dialogs/const'
import {
  CurrencyEnum,
  GetPlanWalletsForWalletsSectionDocument,
  PlanWalletForWalletsSectionFragment,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn, TestMocksType } from '~/test-utils'

import {
  CATALOG_PLAN_WALLETS_ADD_WALLET_TEST_ID,
  CATALOG_PLAN_WALLETS_DELETE_ACTION_TEST_ID,
  CATALOG_PLAN_WALLETS_EDIT_ACTION_TEST_ID,
  CATALOG_PLAN_WALLETS_SEARCH_INPUT_TEST_ID,
  CATALOG_PLAN_WALLETS_SECTION_TEST_ID,
  CatalogPlanWalletsSection,
} from '../CatalogPlanWalletsSection'

NiceModal.register(CENTRALIZED_DIALOG_NAME, CentralizedDialog)

const mockHasPermissions = jest.fn()
const mockOpenWalletDrawer = jest.fn()
const mockOpenDeletePlanWalletDialog = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/components/catalogWallets/drawer/useWalletDrawer', () => ({
  useWalletDrawer: () => ({ openDrawer: mockOpenWalletDrawer }),
}))

jest.mock('~/components/catalogWallets/useDeletePlanWalletDialog', () => ({
  useDeletePlanWalletDialog: () => ({
    openDeletePlanWalletDialog: mockOpenDeletePlanWalletDialog,
  }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

const buildWallet = (
  overrides: Partial<PlanWalletForWalletsSectionFragment>,
): PlanWalletForWalletsSectionFragment => ({
  __typename: 'PlanWallet',
  id: 'wallet-a',
  name: 'Wallet A',
  code: 'wallet_a',
  priority: 1,
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  scope: [],
  taxes: [],
  ...overrides,
})

const walletsFixture = [
  buildWallet({}),
  buildWallet({ id: 'wallet-b', name: '', code: 'wallet_b', priority: 2 }),
]

const buildListMock = (
  collection: PlanWalletForWalletsSectionFragment[],
  page = 1,
  onRequest?: jest.Mock,
  searchTerm?: string,
): TestMocksType[number] => ({
  request: {
    query: GetPlanWalletsForWalletsSectionDocument,
    variables: { planId: 'plan-1', page, limit: 20, ...(searchTerm && { searchTerm }) },
  },
  result: () => {
    onRequest?.()

    return {
      data: {
        planWallets: {
          __typename: 'PlanWalletCollection',
          collection,
          metadata: {
            __typename: 'CollectionMetadata',
            currentPage: page,
            totalPages: 1,
            totalCount: collection.length,
          },
        },
      },
    }
  },
})

const renderSection = (
  mocks: TestMocksType,
  {
    currency = CurrencyEnum.Eur,
    isCodeLocked = false,
  }: { currency?: CurrencyEnum | null; isCodeLocked?: boolean } = {},
): RenderResult =>
  render(
    <AllTheProviders forceTypenames mocks={mocks}>
      <NiceModal.Provider>
        <CatalogPlanWalletsSection
          catalogPlanId="plan-1"
          currency={currency ?? undefined}
          isCodeLocked={isCodeLocked}
        />
      </NiceModal.Provider>
    </AllTheProviders>,
  )

const waitForRows = async (): Promise<void> => {
  await waitFor(() => expect(screen.getByText('Wallet A')).toBeInTheDocument())
}

const WALLET_DETAILS_PATHS = [
  '/plan-pricing/plan-1/wallets/wallet-a',
  '/plan-pricing/plan-1/wallets/wallet-b',
]

const getRowLinkHrefs = (): Array<string | null> =>
  screen.getAllByRole('link').map((link) => link.getAttribute('href'))

describe('CatalogPlanWalletsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => {
    window.history.pushState({}, '', '/')
  })

  describe('GIVEN a user with plansUpdate', () => {
    beforeEach(() => {
      mockHasPermissions.mockReturnValue(true)
    })

    describe('WHEN the list resolves with two wallets', () => {
      it('THEN should render each row with its code, falling back to the code for an empty name', async () => {
        renderSection([buildListMock(walletsFixture)])
        await waitForRows()

        expect(screen.getByTestId(CATALOG_PLAN_WALLETS_SECTION_TEST_ID)).toBeInTheDocument()
        expect(screen.getByText('wallet_a')).toBeInTheDocument()
        expect(screen.getAllByText('wallet_b')).toHaveLength(2)
        expect(screen.getByTestId(CATALOG_PLAN_WALLETS_ADD_WALLET_TEST_ID)).toBeEnabled()
        expect(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)).toHaveLength(2)
      })
    })

    describe('WHEN the list resolves', () => {
      it('THEN should link each row to its wallet details page', async () => {
        renderSection([buildListMock(walletsFixture)])
        await waitForRows()

        expect(getRowLinkHrefs()).toEqual(expect.arrayContaining(WALLET_DETAILS_PATHS))
      })
    })

    describe('WHEN the row menu is opened', () => {
      it('THEN should offer edit and delete', async () => {
        renderSection([buildListMock(walletsFixture)])
        await waitForRows()

        fireEvent.click(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)[0])

        expect(screen.getByTestId(CATALOG_PLAN_WALLETS_EDIT_ACTION_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(CATALOG_PLAN_WALLETS_DELETE_ACTION_TEST_ID)).toBeInTheDocument()
      })
    })

    describe.each([{ isCodeLocked: false }, { isCodeLocked: true }])(
      'WHEN add wallet is clicked with isCodeLocked $isCodeLocked',
      ({ isCodeLocked }) => {
        it('THEN should open the create drawer seeded with the plan, currency and code lock', async () => {
          renderSection([buildListMock(walletsFixture)], { isCodeLocked })
          await waitForRows()

          fireEvent.click(screen.getByTestId(CATALOG_PLAN_WALLETS_ADD_WALLET_TEST_ID))

          expect(mockOpenWalletDrawer).toHaveBeenCalledWith({
            owner: 'plan',
            planId: 'plan-1',
            currency: CurrencyEnum.Eur,
            isCodeLocked,
          })
        })
      },
    )

    describe('WHEN edit is clicked on a row', () => {
      it('THEN should open the edit drawer with that wallet', async () => {
        renderSection([buildListMock(walletsFixture)], { isCodeLocked: true })
        await waitForRows()

        fireEvent.click(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)[0])
        fireEvent.click(screen.getByTestId(CATALOG_PLAN_WALLETS_EDIT_ACTION_TEST_ID))

        expect(mockOpenWalletDrawer).toHaveBeenCalledWith({
          owner: 'plan',
          planId: 'plan-1',
          currency: CurrencyEnum.Eur,
          isCodeLocked: true,
          wallet: expect.objectContaining({ id: 'wallet-a', code: 'wallet_a' }),
        })
      })
    })

    describe('WHEN delete is clicked on a row', () => {
      it('THEN should open the delete dialog for that wallet id', async () => {
        renderSection([buildListMock(walletsFixture)])
        await waitForRows()

        fireEvent.click(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)[1])
        fireEvent.click(screen.getByTestId(CATALOG_PLAN_WALLETS_DELETE_ACTION_TEST_ID))

        expect(mockOpenDeletePlanWalletDialog).toHaveBeenCalledWith('wallet-b')
      })
    })

    describe('WHEN the plan currency is not loaded yet', () => {
      it('THEN should disable add wallet and hide edit, keeping delete', async () => {
        renderSection([buildListMock(walletsFixture)], { currency: null })
        await waitForRows()

        const addButton = screen.getByTestId(CATALOG_PLAN_WALLETS_ADD_WALLET_TEST_ID)

        expect(addButton).toBeDisabled()

        fireEvent.click(addButton)
        expect(mockOpenWalletDrawer).not.toHaveBeenCalled()

        fireEvent.click(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)[0])

        expect(
          screen.queryByTestId(CATALOG_PLAN_WALLETS_EDIT_ACTION_TEST_ID),
        ).not.toBeInTheDocument()
        expect(screen.getByTestId(CATALOG_PLAN_WALLETS_DELETE_ACTION_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the URL carries page 2', () => {
      it('THEN should query page 2 with the default limit', async () => {
        const onRequest = jest.fn()

        window.history.pushState({}, '', '/?page=2')
        renderSection([buildListMock(walletsFixture, 2, onRequest)])

        await waitFor(() => expect(onRequest).toHaveBeenCalled())
      })
    })

    describe('WHEN a search term is typed', () => {
      it('THEN should reset to page 1 and list only the wallets matching that term', async () => {
        const user = userEvent.setup({ pointerEventsCheck: 0 })
        const onSearchRequest = jest.fn()

        renderSection([
          buildListMock(walletsFixture),
          buildListMock([walletsFixture[0]], 1, onSearchRequest, 'wallet_a'),
        ])
        await waitForRows()

        const searchContainer = screen.getByTestId(CATALOG_PLAN_WALLETS_SEARCH_INPUT_TEST_ID)
        const searchInput = (searchContainer.querySelector('input') ??
          searchContainer) as HTMLInputElement

        await user.type(searchInput, 'wallet_a')

        expect(testMockNavigateFn).toHaveBeenCalledWith({ search: '' }, { replace: true })
        await waitFor(() => expect(onSearchRequest).toHaveBeenCalled(), { timeout: 2000 })
        await waitForRows()
        expect(screen.queryByText('wallet_b')).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a user without plansUpdate', () => {
    beforeEach(() => {
      mockHasPermissions.mockReturnValue(false)
    })

    describe('WHEN the list resolves', () => {
      it('THEN should hide add wallet and every row action', async () => {
        renderSection([buildListMock(walletsFixture)])
        await waitForRows()

        expect(
          screen.queryByTestId(CATALOG_PLAN_WALLETS_ADD_WALLET_TEST_ID),
        ).not.toBeInTheDocument()
        expect(screen.queryAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)).toHaveLength(0)
      })

      it('THEN should still link each row to its wallet details page', async () => {
        renderSection([buildListMock(walletsFixture)])
        await waitForRows()

        expect(getRowLinkHrefs()).toEqual(expect.arrayContaining(WALLET_DETAILS_PATHS))
      })
    })
  })
})
