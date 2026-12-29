import { fireEvent, render, RenderResult, screen } from '@testing-library/react'

import {
  GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID,
  GENERIC_PLACEHOLDER_TITLE_TEST_ID,
} from '~/components/designSystem/GenericPlaceholder'
import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import { addToast } from '~/core/apolloClient'
import { copyToClipboard } from '~/core/utils/copyToClipboard'
import {
  ContractWalletForWalletsSectionFragment,
  CurrencyEnum,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import {
  CONTRACT_WALLETS_ADD_WALLET_TEST_ID,
  CONTRACT_WALLETS_COPY_CODE_ACTION_TEST_ID,
  CONTRACT_WALLETS_EDIT_ACTION_TEST_ID,
  CONTRACT_WALLETS_SEARCH_INPUT_TEST_ID,
  CONTRACT_WALLETS_SECTION_TEST_ID,
  CONTRACT_WALLETS_TOP_UP_ACTION_TEST_ID,
  ContractWalletsSection,
} from '../ContractWalletsSection'

const mockHasPermissions = jest.fn()
const mockOpenWalletDrawer = jest.fn()
const mockOpenTopUpDrawer = jest.fn()
const mockGetContractWallets = jest.fn()

let mockWalletsCollection: ContractWalletForWalletsSectionFragment[] = []
let mockQueryVariables: { searchTerm?: string } = {}

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/components/catalogWallets/drawer/useWalletDrawer', () => ({
  useWalletDrawer: () => ({ openDrawer: mockOpenWalletDrawer }),
}))

jest.mock('~/components/catalogWallets/topUp/useTopUpContractWalletDrawer', () => ({
  useTopUpContractWalletDrawer: () => ({ openDrawer: mockOpenTopUpDrawer }),
}))

jest.mock('~/core/utils/copyToClipboard', () => ({
  copyToClipboard: jest.fn(),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetContractWalletsForWalletsSectionLazyQuery: () => [
    mockGetContractWallets,
    {
      data: {
        contractWallets: {
          collection: mockWalletsCollection,
          metadata: {
            currentPage: 1,
            totalPages: 1,
            totalCount: mockWalletsCollection.length,
          },
        },
      },
      loading: false,
      error: undefined,
      variables: mockQueryVariables,
    },
  ],
}))

const CONTRACT_ID = 'contract-1'

const buildWallet = (
  overrides: Partial<ContractWalletForWalletsSectionFragment> = {},
): ContractWalletForWalletsSectionFragment => ({
  __typename: 'ContractWallet',
  id: 'wallet-a',
  name: 'Wallet A',
  code: 'wallet_a',
  priority: 1,
  currency: CurrencyEnum.Usd,
  balanceCents: '1234',
  ongoingBalanceCents: '1000',
  topUpMinAmountCents: '500',
  topUpMaxAmountCents: '9000',
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  scope: [],
  taxes: [],
  ...overrides,
})

const WALLETS_FIXTURE = [
  buildWallet(),
  buildWallet({ id: 'wallet-b', name: '', code: 'wallet_b', priority: 2 }),
]

type SectionProps = {
  currency?: CurrencyEnum
  isReadOnly?: boolean
  isTopUpOpen?: boolean
}

const renderSection = ({
  currency = CurrencyEnum.Usd,
  isReadOnly = false,
  isTopUpOpen = true,
}: SectionProps = {}): RenderResult =>
  render(
    <AllTheProviders>
      <ContractWalletsSection
        contractId={CONTRACT_ID}
        currency={currency}
        isReadOnly={isReadOnly}
        isTopUpOpen={isTopUpOpen}
      />
    </AllTheProviders>,
  )

const waitForRows = async (): Promise<void> => {
  await screen.findByText('Wallet A')
}

const openFirstRowMenu = (): void => {
  fireEvent.click(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)[0])
}

describe('ContractWalletsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockWalletsCollection = WALLETS_FIXTURE
    mockQueryVariables = {}
  })

  describe('GIVEN a user with contractsUpdate', () => {
    beforeEach(() => {
      mockHasPermissions.mockReturnValue(true)
    })

    describe('WHEN the list resolves with two wallets', () => {
      it('THEN should render each row, falling back to the code for an empty name', async () => {
        renderSection()
        await waitForRows()

        expect(screen.getByTestId(CONTRACT_WALLETS_SECTION_TEST_ID)).toBeInTheDocument()
        expect(screen.getByText('wallet_a')).toBeInTheDocument()
        expect(screen.getAllByText('wallet_b')).toHaveLength(2)
        expect(mockGetContractWallets).toHaveBeenCalled()
      })

      it('THEN should render the formatted balance', async () => {
        renderSection()
        await waitForRows()

        expect(screen.getAllByText('$12.34')).toHaveLength(2)
      })

      it('THEN should render the search input', async () => {
        renderSection()
        await waitForRows()

        expect(screen.getByTestId(CONTRACT_WALLETS_SEARCH_INPUT_TEST_ID)).toBeInTheDocument()
      })

      it('THEN should link each row to its contract wallet details page', async () => {
        renderSection()
        await waitForRows()

        const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))

        expect(hrefs).toEqual(
          expect.arrayContaining([
            `/contracts/${CONTRACT_ID}/wallets/wallet-a`,
            `/contracts/${CONTRACT_ID}/wallets/wallet-b`,
          ]),
        )
      })
    })

    describe('WHEN add wallet is clicked', () => {
      it('THEN should open the create drawer seeded with the contract and currency', async () => {
        renderSection({ currency: CurrencyEnum.Eur })
        await waitForRows()

        fireEvent.click(screen.getByTestId(CONTRACT_WALLETS_ADD_WALLET_TEST_ID))

        expect(mockOpenWalletDrawer).toHaveBeenCalledWith({
          owner: 'contract',
          contractId: CONTRACT_ID,
          currency: CurrencyEnum.Eur,
        })
      })
    })

    describe('WHEN the contract is terminated', () => {
      it('THEN should hide add wallet, top-up and edit, keeping copy code', async () => {
        renderSection({ isReadOnly: true, isTopUpOpen: false })
        await waitForRows()

        expect(screen.queryByTestId(CONTRACT_WALLETS_ADD_WALLET_TEST_ID)).not.toBeInTheDocument()

        openFirstRowMenu()

        expect(screen.queryByTestId(CONTRACT_WALLETS_EDIT_ACTION_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(CONTRACT_WALLETS_TOP_UP_ACTION_TEST_ID)).not.toBeInTheDocument()
        expect(screen.getByTestId(CONTRACT_WALLETS_COPY_CODE_ACTION_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the row menu is opened on an open contract', () => {
      it('THEN should offer copy code, top-up and edit', async () => {
        renderSection()
        await waitForRows()

        openFirstRowMenu()

        expect(screen.getByTestId(CONTRACT_WALLETS_COPY_CODE_ACTION_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(CONTRACT_WALLETS_TOP_UP_ACTION_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(CONTRACT_WALLETS_EDIT_ACTION_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the contract is closed for top-ups', () => {
      it('THEN should hide the top-up action', async () => {
        renderSection({ isTopUpOpen: false })
        await waitForRows()

        openFirstRowMenu()

        expect(screen.queryByTestId(CONTRACT_WALLETS_TOP_UP_ACTION_TEST_ID)).not.toBeInTheDocument()
        expect(screen.getByTestId(CONTRACT_WALLETS_EDIT_ACTION_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN copy code is clicked', () => {
      it('THEN should copy the wallet code and toast', async () => {
        renderSection()
        await waitForRows()

        openFirstRowMenu()
        fireEvent.click(screen.getByTestId(CONTRACT_WALLETS_COPY_CODE_ACTION_TEST_ID))

        expect(copyToClipboard).toHaveBeenCalledWith('wallet_a')
        expect(addToast).toHaveBeenCalledWith(
          expect.objectContaining({ severity: 'info', translateKey: expect.any(String) }),
        )
      })
    })

    describe('WHEN top-up is clicked', () => {
      it('THEN should open the top-up drawer with the wallet, currency and limits', async () => {
        renderSection()
        await waitForRows()

        openFirstRowMenu()
        fireEvent.click(screen.getByTestId(CONTRACT_WALLETS_TOP_UP_ACTION_TEST_ID))

        expect(mockOpenTopUpDrawer).toHaveBeenCalledWith({
          walletId: 'wallet-a',
          currency: CurrencyEnum.Usd,
          topUpMinAmountCents: '500',
          topUpMaxAmountCents: '9000',
        })
      })
    })

    describe('WHEN edit is clicked', () => {
      it('THEN should open the edit drawer with that wallet', async () => {
        renderSection({ currency: CurrencyEnum.Eur })
        await waitForRows()

        openFirstRowMenu()
        fireEvent.click(screen.getByTestId(CONTRACT_WALLETS_EDIT_ACTION_TEST_ID))

        expect(mockOpenWalletDrawer).toHaveBeenCalledWith({
          owner: 'contract',
          contractId: CONTRACT_ID,
          currency: CurrencyEnum.Usd,
          wallet: expect.objectContaining({ id: 'wallet-a', code: 'wallet_a' }),
        })
      })
    })
  })

  describe('GIVEN a user without contractsUpdate', () => {
    beforeEach(() => {
      mockHasPermissions.mockReturnValue(false)
    })

    describe('WHEN the row menu is opened', () => {
      it('THEN should hide add wallet and offer only copy code', async () => {
        renderSection()
        await waitForRows()

        expect(screen.queryByTestId(CONTRACT_WALLETS_ADD_WALLET_TEST_ID)).not.toBeInTheDocument()

        openFirstRowMenu()

        expect(screen.getByTestId(CONTRACT_WALLETS_COPY_CODE_ACTION_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(CONTRACT_WALLETS_TOP_UP_ACTION_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(CONTRACT_WALLETS_EDIT_ACTION_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a contract without wallets', () => {
    beforeEach(() => {
      mockHasPermissions.mockReturnValue(true)
      mockWalletsCollection = []
    })

    describe('WHEN no search narrows the list', () => {
      it('THEN should render the empty state', async () => {
        renderSection()

        expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID)).toHaveTextContent(
          'No wallets have been added yet',
        )
        expect(screen.getByTestId(GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID)).toHaveTextContent(
          'Wallets defined on this contract will appear here.',
        )
        expect(screen.queryAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)).toHaveLength(0)
      })
    })

    describe('WHEN a search returns no result', () => {
      it('THEN should render the no result state instead of the empty state', async () => {
        mockQueryVariables = { searchTerm: 'unknown' }

        renderSection()

        expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TITLE_TEST_ID)).toHaveTextContent(
          'No wallets found',
        )
        expect(screen.getByTestId(GENERIC_PLACEHOLDER_SUBTITLE_TEST_ID)).toHaveTextContent(
          'Could you enter another keyword?',
        )
      })
    })
  })
})
