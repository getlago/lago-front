import { render as rtlRender, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps } from 'react'
import { useParams } from 'react-router'

import { CreditAllocationsSection } from '~/components/catalogWallets/creditAllocations/CreditAllocationsSection'
import { ContractWalletTransactionsSection } from '~/components/catalogWallets/transactions/ContractWalletTransactionsSection'
import { WalletAlertsSection } from '~/components/catalogWallets/walletAlerts/WalletAlertsSection'
import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { TYPOGRAPHY_WITH_COPY_BUTTON_TEST_ID } from '~/components/designSystem/TypographyWithCopy'
import { BREADCRUMB_NAV_TEST_ID } from '~/components/MainHeader/Breadcrumb'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import {
  ContractStatusEnum,
  ContractWalletForDetailsFragment,
  CurrencyEnum,
  PlanWalletForDetailsFragment,
  ResourceTypeEnum,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import { WalletDetailsData } from '../types'
import { WalletActivityLogs } from '../WalletActivityLogs'
import {
  WALLET_DETAILS_ACTIONS_TEST_ID,
  WALLET_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID,
  WALLET_DETAILS_DELETE_TEST_ID,
  WALLET_DETAILS_EDIT_TEST_ID,
  WALLET_DETAILS_OVERVIEW_TAB_TEST_ID,
  WALLET_DETAILS_TOP_UP_TEST_ID,
  WalletDetailsView,
} from '../WalletDetailsView'
import { WalletMetadataSection } from '../WalletMetadataSection'
import { WalletOverviewNav } from '../WalletOverviewNav'
import { WalletOverviewSection } from '../WalletOverviewSection'

jest.setTimeout(15000)

const mockOpenWalletDrawer = jest.fn()
const mockOpenTopUpDrawer = jest.fn()
const mockOpenDeletePlanWalletDialog = jest.fn()
const mockHasPermissions = jest.fn()
let mockIsPremium = true

const mockWalletOverviewSection = jest.fn<null, [ComponentProps<typeof WalletOverviewSection>]>(
  () => null,
)
const mockWalletMetadataSection = jest.fn<null, [ComponentProps<typeof WalletMetadataSection>]>(
  () => null,
)
const mockTransactionsSection = jest.fn<
  null,
  [ComponentProps<typeof ContractWalletTransactionsSection>]
>(() => null)
const mockCreditAllocationsSection = jest.fn<
  null,
  [ComponentProps<typeof CreditAllocationsSection>]
>(() => null)
const mockWalletAlertsSection = jest.fn<null, [ComponentProps<typeof WalletAlertsSection>]>(
  () => null,
)
const mockWalletOverviewNav = jest.fn<null, [ComponentProps<typeof WalletOverviewNav>]>(() => null)
const mockWalletActivityLogs = jest.fn<null, [ComponentProps<typeof WalletActivityLogs>]>(
  () => null,
)

jest.mock('../WalletOverviewSection', () => ({
  WalletOverviewSection: (props: ComponentProps<typeof WalletOverviewSection>) =>
    mockWalletOverviewSection(props),
}))

jest.mock('../WalletMetadataSection', () => ({
  WalletMetadataSection: (props: ComponentProps<typeof WalletMetadataSection>) =>
    mockWalletMetadataSection(props),
}))

jest.mock('~/components/catalogWallets/transactions/ContractWalletTransactionsSection', () => ({
  ContractWalletTransactionsSection: (
    props: ComponentProps<typeof ContractWalletTransactionsSection>,
  ) => mockTransactionsSection(props),
}))

jest.mock('~/components/catalogWallets/creditAllocations/CreditAllocationsSection', () => ({
  CreditAllocationsSection: (props: ComponentProps<typeof CreditAllocationsSection>) =>
    mockCreditAllocationsSection(props),
}))

jest.mock('~/components/catalogWallets/walletAlerts/WalletAlertsSection', () => ({
  WalletAlertsSection: (props: ComponentProps<typeof WalletAlertsSection>) =>
    mockWalletAlertsSection(props),
}))

let mockAlertCounts: { plan?: number; contract?: number } = {}
let mockCounts: { plan?: number; contract?: number } = {}

const mockBuildCount = (field: string, skip: boolean, totalCount?: number): object => ({
  data: skip || totalCount === undefined ? undefined : { [field]: { metadata: { totalCount } } },
})

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetPlanWalletCreditAllocationsCountForNavQuery: ({ skip }: { skip: boolean }) =>
    mockBuildCount('planWalletCreditAllocations', skip, mockCounts.plan),
  useGetContractWalletCreditAllocationsCountForNavQuery: ({ skip }: { skip: boolean }) =>
    mockBuildCount('contractWalletCreditAllocations', skip, mockCounts.contract),
  useGetPlanWalletAlertsCountForNavQuery: ({ skip }: { skip: boolean }) =>
    mockBuildCount('planWalletAlerts', skip, mockAlertCounts.plan),
  useGetContractWalletAlertsCountForNavQuery: ({ skip }: { skip: boolean }) =>
    mockBuildCount('contractWalletAlerts', skip, mockAlertCounts.contract),
}))

jest.mock('../WalletOverviewNav', () => ({
  WalletOverviewNav: (props: ComponentProps<typeof WalletOverviewNav>) =>
    mockWalletOverviewNav(props),
}))

jest.mock('../WalletActivityLogs', () => ({
  WalletActivityLogs: (props: ComponentProps<typeof WalletActivityLogs>) =>
    mockWalletActivityLogs(props),
}))

jest.mock('~/components/catalogWallets/drawer/useWalletDrawer', () => ({
  useWalletDrawer: () => ({ openDrawer: mockOpenWalletDrawer }),
}))

jest.mock('~/components/catalogWallets/topUp/useTopUpContractWalletDrawer', () => ({
  useTopUpContractWalletDrawer: () => ({ openDrawer: mockOpenTopUpDrawer }),
}))

jest.mock('~/components/catalogWallets/useDeletePlanWalletDialog', () => ({
  useDeletePlanWalletDialog: () => ({
    openDeletePlanWalletDialog: mockOpenDeletePlanWalletDialog,
  }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const PLAN_ID = 'catalog-plan-1'
const CONTRACT_ID = 'contract-1'
const WALLET_ID = 'wallet-1'

const PLAN_WALLETS_PATH = `/plan-pricing/${PLAN_ID}/overview/wallets`
const CONTRACT_WALLETS_PATH = `/contracts/${CONTRACT_ID}/overview/wallets`

const PLAN_WALLET: PlanWalletForDetailsFragment = {
  id: WALLET_ID,
  name: 'Prepaid credits',
  code: 'prepaid_credits',
  priority: 1,
  currency: CurrencyEnum.Eur,
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  scope: [],
  taxes: [],
  metadata: [
    { key: 'region', value: 'eu' },
    { key: 'tier', value: 'gold' },
  ],
}

const CONTRACT_WALLET: ContractWalletForDetailsFragment = {
  id: WALLET_ID,
  name: 'Contract credits',
  code: 'contract_credits',
  priority: 2,
  currency: CurrencyEnum.Usd,
  taxApplication: WalletTaxApplicationEnum.TaxOnConsumption,
  topUpMinAmountCents: '500',
  topUpMaxAmountCents: '9000',
  scope: [],
  taxes: [],
  metadata: null,
  contract: {
    id: CONTRACT_ID,
    name: 'Acme contract',
    externalId: 'acme_contract',
    status: ContractStatusEnum.Pending,
    endedAt: null,
    terminatedAt: null,
    plan: null,
  },
}

const buildPlanData = (
  overrides: { isLocked?: boolean; wallet?: Partial<PlanWalletForDetailsFragment> } = {},
): WalletDetailsData => ({
  owner: 'plan',
  parent: { id: PLAN_ID, name: 'Enterprise plan', isLocked: overrides.isLocked ?? false },
  wallet: { ...PLAN_WALLET, ...overrides.wallet },
  appliedRateCards: [],
})

const buildContractData = (
  overrides: { isLocked?: boolean; isTopUpOpen?: boolean } = {},
): WalletDetailsData => ({
  owner: 'contract',
  parent: { id: CONTRACT_ID, name: 'Acme contract', isLocked: overrides.isLocked ?? false },
  wallet: CONTRACT_WALLET,
  appliedRateCards: [],
  isTopUpOpen: overrides.isTopUpOpen ?? false,
})

type ViewProps = ComponentProps<typeof WalletDetailsView>

const ViewWithHeader = (props: ViewProps): JSX.Element => (
  <>
    <MainHeader />
    <WalletDetailsView {...props} />
  </>
)

const getLoadedViewProps = (data: WalletDetailsData): ViewProps => ({
  owner: data.owner,
  data,
  loading: false,
  hasError: false,
})

const renderWithHeader = (props: ViewProps): ReturnType<typeof rtlRender> =>
  rtlRender(<ViewWithHeader {...props} />, {
    wrapper: ({ children }) => <AllTheProviders>{children}</AllTheProviders>,
  })

const renderView = (data: WalletDetailsData): ReturnType<typeof rtlRender> =>
  renderWithHeader(getLoadedViewProps(data))

const grantPermissions = (granted: string[]): void => {
  mockHasPermissions.mockImplementation((permissions: string[]) =>
    permissions.every((permission) => granted.includes(permission)),
  )
}

const getBreadcrumbLinks = (): HTMLElement[] =>
  within(screen.getAllByTestId(BREADCRUMB_NAV_TEST_ID)[0]).getAllByRole('link')

const openActions = async (): Promise<void> => {
  await userEvent.click((await screen.findAllByTestId(WALLET_DETAILS_ACTIONS_TEST_ID))[0])
}

const getLastProps = <T,>(mock: jest.Mock<null, [T]>): T => {
  const lastCall = mock.mock.calls.at(-1)

  if (!lastCall) throw new Error('component was never rendered')

  return lastCall[0]
}

const waitForOverviewSection = async (): Promise<void> => {
  await waitFor(() => expect(mockWalletOverviewSection).toHaveBeenCalled())
}

describe('WalletDetailsView', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useParams).mockReturnValue({})
    grantPermissions(['plansUpdate', 'contractsUpdate', 'auditLogsView'])
    mockIsPremium = true
    mockCounts = {}
    mockAlertCounts = {}
    window.history.pushState({}, '', '/')
  })

  describe('GIVEN no data', () => {
    describe('WHEN the wallet is still loading', () => {
      it('THEN should render neither the sections nor the error placeholder', async () => {
        renderWithHeader({ owner: 'plan', data: undefined, loading: true, hasError: false })

        await waitFor(() =>
          expect(getBreadcrumbLinks().map((link) => link.getAttribute('href'))).toEqual([
            '/plan-pricing',
          ]),
        )
        expect(screen.queryByTestId(GENERIC_PLACEHOLDER_TEST_ID)).not.toBeInTheDocument()
        expect(mockWalletOverviewSection).not.toHaveBeenCalled()
        expect(mockWalletMetadataSection).not.toHaveBeenCalled()
      })
    })

    describe.each([
      { owner: 'plan' as const, rootPath: '/plan-pricing' },
      { owner: 'contract' as const, rootPath: '/contracts' },
    ])('WHEN the $owner wallet failed to load', ({ owner, rootPath }) => {
      it('THEN should show the error placeholder under the root crumb', async () => {
        renderWithHeader({ owner, data: undefined, loading: false, hasError: true })

        expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
        expect(getBreadcrumbLinks().map((link) => link.getAttribute('href'))).toEqual([rootPath])
        expect(mockWalletOverviewSection).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a loaded wallet', () => {
    describe.each([
      {
        owner: 'plan',
        data: buildPlanData(),
        rootPath: '/plan-pricing',
        parentPath: PLAN_WALLETS_PATH,
        parentName: 'Enterprise plan',
        name: 'Prepaid credits',
        code: 'prepaid_credits',
      },
      {
        owner: 'contract',
        data: buildContractData(),
        rootPath: '/contracts',
        parentPath: CONTRACT_WALLETS_PATH,
        parentName: 'Acme contract',
        name: 'Contract credits',
        code: 'contract_credits',
      },
    ])(
      'WHEN the wallet belongs to a $owner',
      ({ data, rootPath, parentPath, parentName, name, code }) => {
        it('THEN should link the root crumb and the parent crumb to the parent wallets section', async () => {
          renderView(data)

          await waitFor(() =>
            expect(getBreadcrumbLinks().map((link) => link.getAttribute('href'))).toEqual([
              rootPath,
              parentPath,
            ]),
          )
          expect(getBreadcrumbLinks()[1]).toHaveTextContent(parentName)
        })

        it('THEN should show the wallet name as title and its code as subtitle', async () => {
          renderView(data)

          await waitFor(() =>
            expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
              name,
            ),
          )
          expect(screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)[0]).toHaveTextContent(code)
        })

        it('THEN should render the code as a copy to clipboard button', async () => {
          renderView(data)

          await waitFor(() =>
            expect(
              within(screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)[0]).getByTestId(
                TYPOGRAPHY_WITH_COPY_BUTTON_TEST_ID,
              ),
            ).toHaveTextContent(code),
          )
        })
      },
    )

    describe('WHEN the wallet has no name', () => {
      it('THEN should fall back to the code as title', async () => {
        renderView(buildPlanData({ wallet: { name: null } }))

        await waitFor(() =>
          expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
            'prepaid_credits',
          ),
        )
      })
    })

    describe('WHEN the overview renders', () => {
      it('THEN should pass the wallet, its applied rate cards and the metadata count down', async () => {
        const data = buildPlanData()

        renderView(data)
        await waitForOverviewSection()

        expect(getLastProps(mockWalletOverviewSection)).toEqual(
          expect.objectContaining({ wallet: data.wallet, appliedRateCards: data.appliedRateCards }),
        )
        expect(getLastProps(mockWalletOverviewNav)).toEqual(
          expect.objectContaining({
            activeSection: WalletOverviewSectionsEnum.walletOverview,
            metadataCount: 2,
          }),
        )
      })

      it('THEN should count no metadata when the wallet has none', async () => {
        renderView(buildContractData())
        await waitForOverviewSection()

        expect(getLastProps(mockWalletOverviewNav).metadataCount).toBe(0)
      })

      it.each([
        [
          'plan',
          buildPlanData(),
          `/plan-pricing/${PLAN_ID}/wallets/${WALLET_ID}/overview`,
          `/plan-pricing/${PLAN_ID}/wallets/${WALLET_ID}/overview/metadata`,
        ],
        [
          'contract',
          buildContractData(),
          `/contracts/${CONTRACT_ID}/wallets/${WALLET_ID}/overview`,
          `/contracts/${CONTRACT_ID}/wallets/${WALLET_ID}/overview/metadata`,
        ],
      ])('THEN should build the %s side nav paths', async (_, data, overviewPath, metadataPath) => {
        renderView(data)
        await waitForOverviewSection()

        const { getSectionPath } = getLastProps(mockWalletOverviewNav)

        expect(getSectionPath(WalletOverviewSectionsEnum.walletOverview)).toBe(overviewPath)
        expect(getSectionPath(WalletOverviewSectionsEnum.metadata)).toBe(metadataPath)
      })
    })
  })

  describe('GIVEN the section route param', () => {
    describe('WHEN it is metadata', () => {
      it('THEN should render the metadata section instead of the overview', async () => {
        jest.mocked(useParams).mockReturnValue({ section: WalletOverviewSectionsEnum.metadata })

        renderView(buildPlanData())

        await waitFor(() => expect(mockWalletMetadataSection).toHaveBeenCalled())
        expect(mockWalletOverviewSection).not.toHaveBeenCalled()
        expect(getLastProps(mockWalletMetadataSection)).toEqual({
          owner: 'plan',
          walletId: WALLET_ID,
          metadata: PLAN_WALLET.metadata,
          canEdit: true,
        })
        expect(getLastProps(mockWalletOverviewNav).activeSection).toBe(
          WalletOverviewSectionsEnum.metadata,
        )
      })

      it('THEN should pass an empty list when the wallet has no metadata', async () => {
        jest.mocked(useParams).mockReturnValue({ section: WalletOverviewSectionsEnum.metadata })

        renderView(buildContractData())

        await waitFor(() => expect(mockWalletMetadataSection).toHaveBeenCalled())
        expect(getLastProps(mockWalletMetadataSection).metadata).toEqual([])
      })
    })

    describe.each([
      ['missing', undefined],
      ['unknown', 'not-a-section'],
      ['the contract-only transactions section', WalletOverviewSectionsEnum.walletTransactions],
    ])('WHEN it is %s', (_, section) => {
      it('THEN should render the overview section', async () => {
        jest.mocked(useParams).mockReturnValue({ section })

        renderView(buildPlanData())

        await waitForOverviewSection()
        expect(mockWalletMetadataSection).not.toHaveBeenCalled()
        expect(getLastProps(mockWalletOverviewNav).activeSection).toBe(
          WalletOverviewSectionsEnum.walletOverview,
        )
      })
    })
  })

  describe('GIVEN the transactions section of a contract wallet', () => {
    beforeEach(() => {
      jest
        .mocked(useParams)
        .mockReturnValue({ section: WalletOverviewSectionsEnum.walletTransactions })
    })

    it('WHEN topping up is allowed THEN its action should open the top-up drawer', async () => {
      renderView(buildContractData({ isTopUpOpen: true }))
      await waitFor(() => expect(mockTransactionsSection).toHaveBeenCalled())

      const { walletId, onTopUp } = getLastProps(mockTransactionsSection)

      onTopUp?.()

      expect(walletId).toBe(WALLET_ID)
      expect(mockOpenTopUpDrawer).toHaveBeenCalledWith({
        walletId: WALLET_ID,
        currency: CurrencyEnum.Usd,
        topUpMinAmountCents: '500',
        topUpMaxAmountCents: '9000',
      })
      expect(mockWalletOverviewSection).not.toHaveBeenCalled()
    })

    it.each([
      ['the contract is closed for credit', ['contractsUpdate'], false],
      ['the member lacks contractsUpdate', ['plansUpdate'], true],
    ])('WHEN %s THEN should render without a top-up action', async (_, granted, isTopUpOpen) => {
      grantPermissions(granted)
      renderView(buildContractData({ isTopUpOpen }))

      await waitFor(() => expect(mockTransactionsSection).toHaveBeenCalled())
      expect(getLastProps(mockTransactionsSection).onTopUp).toBeUndefined()
    })
  })

  describe('GIVEN the metadata section edit rights', () => {
    it.each([
      { owner: 'plan', granted: ['plansUpdate'], isLocked: false, canEdit: true },
      { owner: 'plan', granted: ['plansUpdate'], isLocked: true, canEdit: true },
      { owner: 'plan', granted: ['contractsUpdate'], isLocked: false, canEdit: false },
      { owner: 'contract', granted: ['contractsUpdate'], isLocked: false, canEdit: true },
      { owner: 'contract', granted: ['contractsUpdate'], isLocked: true, canEdit: false },
      { owner: 'contract', granted: ['plansUpdate'], isLocked: false, canEdit: false },
    ])(
      'WHEN a $owner wallet is shown with $granted and a locked parent $isLocked THEN canEdit should be $canEdit',
      async ({ owner, granted, isLocked, canEdit }) => {
        jest.mocked(useParams).mockReturnValue({ section: WalletOverviewSectionsEnum.metadata })
        grantPermissions(granted)

        renderView(owner === 'plan' ? buildPlanData({ isLocked }) : buildContractData({ isLocked }))

        await waitFor(() => expect(mockWalletMetadataSection).toHaveBeenCalled())
        expect(getLastProps(mockWalletMetadataSection).canEdit).toBe(canEdit)
      },
    )
  })

  describe('GIVEN the activity logs tab', () => {
    describe('WHEN the organization is premium and the member has auditLogsView', () => {
      it('THEN should show the tab', async () => {
        mockIsPremium = true
        grantPermissions(['auditLogsView'])

        renderView(buildPlanData())

        expect(await screen.findByTestId(WALLET_DETAILS_OVERVIEW_TAB_TEST_ID)).toBeVisible()
        expect(screen.getByTestId(WALLET_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID)).toBeVisible()
      })
    })

    describe.each([
      {
        owner: 'plan',
        data: buildPlanData(),
        path: `/plan-pricing/${PLAN_ID}/wallets/${WALLET_ID}/activity-logs`,
      },
      {
        owner: 'contract',
        data: buildContractData(),
        path: `/contracts/${CONTRACT_ID}/wallets/${WALLET_ID}/activity-logs`,
      },
    ])('WHEN the URL is the $owner wallet activity logs tab', ({ owner, data, path }) => {
      it('THEN should render the activity logs of this wallet instead of the overview', async () => {
        window.history.pushState({}, '', path)

        renderView(data)

        await waitFor(() =>
          expect(mockWalletActivityLogs).toHaveBeenCalledWith({
            resourceType:
              owner === 'plan' ? ResourceTypeEnum.PlanWallet : ResourceTypeEnum.ContractWallet,
            resourceId: WALLET_ID,
            subtitle: expect.any(String),
          }),
        )
        expect(mockWalletOverviewSection).not.toHaveBeenCalled()
      })
    })

    it.each([
      { isPremium: false, granted: ['auditLogsView'] },
      { isPremium: true, granted: [] },
    ])(
      'WHEN premium is $isPremium with $granted THEN should hide the tab',
      async ({ isPremium, granted }) => {
        mockIsPremium = isPremium
        grantPermissions(granted)

        renderView(buildPlanData())

        expect(await screen.findByTestId(WALLET_DETAILS_OVERVIEW_TAB_TEST_ID)).toBeVisible()
        expect(
          screen.queryByTestId(WALLET_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID),
        ).not.toBeInTheDocument()
      },
    )
  })

  describe('GIVEN the credit allocation section', () => {
    const planPath = `/plan-pricing/${PLAN_ID}/wallets/${WALLET_ID}/overview/credit-allocation`
    const contractPath = `/contracts/${CONTRACT_ID}/wallets/${WALLET_ID}/overview/credit-allocation`

    beforeEach(() => {
      jest
        .mocked(useParams)
        .mockReturnValue({ section: WalletOverviewSectionsEnum.creditAllocation })
    })

    it.each([
      {
        data: buildPlanData({ isLocked: true }),
        path: planPath,
        canEdit: true,
        wallet: {
          owner: 'plan',
          parentId: PLAN_ID,
          walletId: WALLET_ID,
          currency: CurrencyEnum.Eur,
          isCodeLocked: true,
        },
      },
      {
        data: buildContractData({ isLocked: true }),
        path: contractPath,
        canEdit: false,
        wallet: {
          owner: 'contract',
          parentId: CONTRACT_ID,
          walletId: WALLET_ID,
          currency: CurrencyEnum.Usd,
        },
      },
    ])(
      'WHEN the $data.owner is locked THEN canEdit should be $canEdit',
      async ({ data, path, canEdit, wallet }) => {
        window.history.pushState({}, '', path)

        renderView(data)

        await waitFor(() =>
          expect(mockCreditAllocationsSection).toHaveBeenCalledWith({ wallet, canEdit }),
        )
      },
    )

    it('WHEN the count arrives after the first render THEN the nav should show it', async () => {
      window.history.pushState({}, '', planPath)

      const data = buildPlanData()
      const { rerender } = renderView(data)

      await waitFor(() => expect(mockWalletOverviewNav).toHaveBeenCalled())
      mockCounts = { plan: 7, contract: 9 }
      rerender(<ViewWithHeader {...getLoadedViewProps(data)} />)

      await waitFor(() =>
        expect(getLastProps(mockWalletOverviewNav).creditAllocationsCount).toBe(7),
      )
    })
  })

  describe('GIVEN the wallet alerts section', () => {
    const planPath = `/plan-pricing/${PLAN_ID}/wallets/${WALLET_ID}/overview/wallet-alerts`
    const contractPath = `/contracts/${CONTRACT_ID}/wallets/${WALLET_ID}/overview/wallet-alerts`

    beforeEach(() => {
      jest.mocked(useParams).mockReturnValue({ section: WalletOverviewSectionsEnum.walletAlerts })
    })

    it.each([
      {
        data: buildPlanData({ isLocked: true }),
        path: planPath,
        canEdit: true,
        wallet: {
          owner: 'plan',
          parentId: PLAN_ID,
          walletId: WALLET_ID,
          currency: CurrencyEnum.Eur,
        },
      },
      {
        data: buildContractData({ isLocked: true }),
        path: contractPath,
        canEdit: false,
        wallet: {
          owner: 'contract',
          parentId: CONTRACT_ID,
          walletId: WALLET_ID,
          currency: CurrencyEnum.Usd,
        },
      },
    ])(
      'WHEN the $data.owner is locked THEN canEdit should be $canEdit',
      async ({ data, path, canEdit, wallet }) => {
        window.history.pushState({}, '', path)

        renderView(data)

        await waitFor(() =>
          expect(mockWalletAlertsSection).toHaveBeenCalledWith({ wallet, canEdit }),
        )
      },
    )

    it('WHEN the count arrives after the first render THEN the nav should show it', async () => {
      window.history.pushState({}, '', planPath)

      const data = buildPlanData()
      const { rerender } = renderView(data)

      await waitFor(() => expect(mockWalletOverviewNav).toHaveBeenCalled())
      mockAlertCounts = { plan: 7, contract: 9 }
      rerender(<ViewWithHeader {...getLoadedViewProps(data)} />)

      await waitFor(() => expect(getLastProps(mockWalletOverviewNav).walletAlertsCount).toBe(7))
    })
  })

  describe('GIVEN a plan wallet and a member with plansUpdate', () => {
    beforeEach(() => {
      grantPermissions(['plansUpdate'])
    })

    describe('WHEN "Edit wallet" is used from the actions', () => {
      it('THEN should open the plan wallet drawer in edit mode with the code lock of the plan', async () => {
        const data = buildPlanData({ isLocked: true })

        renderView(data)
        await openActions()
        await userEvent.click(screen.getByTestId(WALLET_DETAILS_EDIT_TEST_ID))

        expect(mockOpenWalletDrawer).toHaveBeenCalledWith({
          owner: 'plan',
          planId: PLAN_ID,
          currency: CurrencyEnum.Eur,
          isCodeLocked: true,
          wallet: data.wallet,
        })
      })
    })

    describe('WHEN the overview edit button is used', () => {
      it('THEN should open the same drawer', async () => {
        const data = buildPlanData()

        renderView(data)
        await waitForOverviewSection()

        getLastProps(mockWalletOverviewSection).onEdit?.()

        expect(mockOpenWalletDrawer).toHaveBeenCalledWith({
          owner: 'plan',
          planId: PLAN_ID,
          currency: CurrencyEnum.Eur,
          isCodeLocked: false,
          wallet: data.wallet,
        })
      })
    })

    describe('WHEN "Delete wallet" is used and the deletion succeeds', () => {
      it('THEN should open the delete dialog then go back to the plan wallets section', async () => {
        renderView(buildPlanData())
        await openActions()
        await userEvent.click(screen.getByTestId(WALLET_DETAILS_DELETE_TEST_ID))

        expect(mockOpenDeletePlanWalletDialog).toHaveBeenCalledWith(WALLET_ID, expect.any(Function))
        expect(testMockNavigateFn).not.toHaveBeenCalled()

        mockOpenDeletePlanWalletDialog.mock.calls[0][1]()

        expect(testMockNavigateFn).toHaveBeenCalledWith(PLAN_WALLETS_PATH)
      })
    })

    describe('WHEN the wallet is refetched with new values', () => {
      // The header only re-pushes its actions when the snapshot key moves, so a key missing the
      // wallet would reopen the drawer with the values from before the edit.
      it('THEN "Edit wallet" should open the drawer with the new values', async () => {
        const { rerender } = renderView(buildPlanData())

        await openActions()
        await userEvent.click(screen.getByTestId(WALLET_DETAILS_EDIT_TEST_ID))

        const refetchedData = buildPlanData({ wallet: { priority: 9, scope: [] } })

        rerender(<ViewWithHeader {...getLoadedViewProps(refetchedData)} />)

        await openActions()
        await userEvent.click(screen.getByTestId(WALLET_DETAILS_EDIT_TEST_ID))

        expect(mockOpenWalletDrawer).toHaveBeenLastCalledWith(
          expect.objectContaining({ wallet: expect.objectContaining({ priority: 9 }) }),
        )
      })
    })
  })

  describe('GIVEN a plan wallet and a member without plansUpdate', () => {
    it('THEN should offer no actions and no overview edit button', async () => {
      grantPermissions(['contractsUpdate'])

      renderView(buildPlanData())
      await waitForOverviewSection()

      expect(screen.queryByTestId(WALLET_DETAILS_ACTIONS_TEST_ID)).not.toBeInTheDocument()
      expect(getLastProps(mockWalletOverviewSection).onEdit).toBeUndefined()
    })
  })

  describe('GIVEN a plan wallet and a member with both update permissions', () => {
    describe('WHEN the actions are opened', () => {
      it('THEN should offer edit then delete, without top-up', async () => {
        grantPermissions(['plansUpdate', 'contractsUpdate'])

        renderView(buildPlanData())
        await openActions()

        expect(screen.getByTestId(WALLET_DETAILS_EDIT_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(WALLET_DETAILS_DELETE_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(WALLET_DETAILS_TOP_UP_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a contract wallet and a member with contractsUpdate', () => {
    beforeEach(() => {
      grantPermissions(['contractsUpdate'])
    })

    describe('WHEN the contract is not locked', () => {
      it('THEN should offer the edit action only, without delete', async () => {
        renderView(buildContractData())
        await openActions()

        expect(screen.getByTestId(WALLET_DETAILS_EDIT_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(WALLET_DETAILS_DELETE_TEST_ID)).not.toBeInTheDocument()
      })

      it('THEN "Edit wallet" should open the contract wallet drawer in edit mode', async () => {
        const data = buildContractData()

        renderView(data)
        await openActions()
        await userEvent.click(screen.getByTestId(WALLET_DETAILS_EDIT_TEST_ID))

        expect(mockOpenWalletDrawer).toHaveBeenCalledWith({
          owner: 'contract',
          contractId: CONTRACT_ID,
          currency: CurrencyEnum.Usd,
          wallet: data.wallet,
        })
      })
    })

    describe('WHEN the contract is open for credit', () => {
      it('THEN should offer top-up then edit, without delete', async () => {
        renderView(buildContractData({ isTopUpOpen: true }))
        await openActions()

        const testIds = screen
          .getAllByRole('button')
          .map((button) => button.getAttribute('data-test'))
          .filter((testId) =>
            [
              WALLET_DETAILS_TOP_UP_TEST_ID,
              WALLET_DETAILS_EDIT_TEST_ID,
              WALLET_DETAILS_DELETE_TEST_ID,
            ].includes(testId ?? ''),
          )

        expect(testIds).toEqual([WALLET_DETAILS_TOP_UP_TEST_ID, WALLET_DETAILS_EDIT_TEST_ID])
      })

      it('THEN "Top-up credits" should open the top-up drawer with the wallet, currency and limits', async () => {
        renderView(buildContractData({ isTopUpOpen: true }))
        await openActions()
        await userEvent.click(screen.getByTestId(WALLET_DETAILS_TOP_UP_TEST_ID))

        expect(mockOpenTopUpDrawer).toHaveBeenCalledWith({
          walletId: WALLET_ID,
          currency: CurrencyEnum.Usd,
          topUpMinAmountCents: '500',
          topUpMaxAmountCents: '9000',
        })
      })
    })

    describe('WHEN the contract is closed for credit', () => {
      it('THEN should offer edit without top-up', async () => {
        renderView(buildContractData({ isTopUpOpen: false }))
        await openActions()

        expect(screen.getByTestId(WALLET_DETAILS_EDIT_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(WALLET_DETAILS_TOP_UP_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the contract is terminated', () => {
      it('THEN should offer no actions and no overview edit button', async () => {
        renderView(buildContractData({ isLocked: true, isTopUpOpen: false }))
        await waitForOverviewSection()

        expect(screen.queryByTestId(WALLET_DETAILS_ACTIONS_TEST_ID)).not.toBeInTheDocument()
        expect(getLastProps(mockWalletOverviewSection).onEdit).toBeUndefined()
      })
    })
  })

  describe('GIVEN a contract wallet and a member without contractsUpdate', () => {
    it('THEN should offer no actions and no overview edit button', async () => {
      grantPermissions(['plansUpdate'])

      renderView(buildContractData({ isTopUpOpen: true }))
      await waitForOverviewSection()

      expect(screen.queryByTestId(WALLET_DETAILS_ACTIONS_TEST_ID)).not.toBeInTheDocument()
      expect(getLastProps(mockWalletOverviewSection).onEdit).toBeUndefined()
    })
  })
})
