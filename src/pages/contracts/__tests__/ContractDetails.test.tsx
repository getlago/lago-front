import { ApolloClient, useApolloClient } from '@apollo/client'
import type { MockedResponse } from '@apollo/client/testing'
import { act, render as rtlRender, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { contractForDrawerFixture } from '~/components/contracts/drawers/contract/__tests__/fixtures'
import { TYPOGRAPHY_WITH_COPY_BUTTON_TEST_ID } from '~/components/designSystem/TypographyWithCopy'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useMainHeaderReader } from '~/components/MainHeader/MainHeaderContext'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { ContractDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  CONTRACT_DETAILS_ROUTE,
  CONTRACT_DETAILS_SECTION_ROUTE,
  CONTRACT_DETAILS_TAB_ROUTE,
  objectDetailsRoutes,
} from '~/core/router/ObjectsRoutes'
import {
  ContractStatusEnum,
  CurrencyEnum,
  FeatureFlagEnum,
  GetContractForDetailsDocument,
} from '~/generated/graphql'
import { TMembershipPermissions } from '~/hooks/usePermissions'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import ContractDetails, {
  CONTRACT_DETAILS_ACTIONS_TEST_ID,
  CONTRACT_DETAILS_CANCEL_TEST_ID,
  CONTRACT_DETAILS_COPY_ID_TEST_ID,
  CONTRACT_DETAILS_PUBLISH_TEST_ID,
  CONTRACT_DETAILS_TERMINATE_TEST_ID,
} from '../ContractDetails'

const mockCopyContractExternalId = jest.fn()
const mockOpenTerminateContractDialog = jest.fn()
const mockPublishContract = jest.fn()
const mockHasPermissions = jest.fn()
const mockCanTerminateContract = jest.fn()
const mockCanEditContract = jest.fn()
let mockIsPremium = true

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn(), update: jest.fn() }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn(), update: jest.fn() }),
}))

jest.mock('~/components/contracts/useCopyContractExternalId', () => ({
  useCopyContractExternalId: () => ({
    copyContractExternalId: mockCopyContractExternalId,
    copyContractExternalIdLabel: 'copy-contract-id',
  }),
}))

jest.mock('~/components/contracts/useTerminateContractDialog', () => ({
  getContractTerminationCopy: jest.requireActual(
    '~/components/contracts/useTerminateContractDialog',
  ).getContractTerminationCopy,
  useTerminateContractDialog: () => ({
    openTerminateContractDialog: mockOpenTerminateContractDialog,
  }),
}))

jest.mock('~/components/contracts/usePublishContract', () => ({
  ...jest.requireActual('~/components/contracts/usePublishContract'),
  usePublishContract: () => ({ publishContract: mockPublishContract }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/useContractPermissionsActions', () => ({
  useContractPermissionsActions: () => ({
    canTerminateContract: mockCanTerminateContract,
    canEditContract: mockCanEditContract,
  }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

type ContractDetailsOverviewMockProps = { isRateCardsLocked: boolean; isWalletTopUpOpen?: boolean }

const mockContractDetailsOverview: jest.Mock<void, [ContractDetailsOverviewMockProps]> = jest.fn()

jest.mock('../details/ContractDetailsOverview', () => ({
  ContractDetailsOverview: (props: ContractDetailsOverviewMockProps) => {
    mockContractDetailsOverview(props)
    return <div data-test="contract-overview" />
  },
}))

jest.mock('../details/ContractUsageSection', () => ({
  ContractUsageSection: () => <div data-test="contract-usage-section" />,
}))

jest.mock('../details/ContractActivityLogs', () => ({
  ContractActivityLogs: ({ contractId }: { contractId: string }) => (
    <div data-test="contract-activity-logs">{contractId}</div>
  ),
}))

const contractFixture = {
  ...contractForDrawerFixture,
  id: 'contract-1',
  externalId: 'external-contract-1',
  name: null,
  status: ContractStatusEnum.Active,
  terminatedAt: null,
  appliedRateCardsCount: 3,
  plan: {
    __typename: 'CatalogPlan',
    id: 'plan-1',
    name: 'Enterprise plan',
    code: 'enterprise',
  },
}

const detailsQueryMock = {
  request: { query: GetContractForDetailsDocument, variables: { id: 'contract-1' } },
  result: { data: { contract: contractFixture } },
}

const mainHeaderConfigSpy = jest.fn()

const MainHeaderConfigSpy = (): null => {
  const { config } = useMainHeaderReader()

  mainHeaderConfigSpy(config)
  return null
}

const ContractDetailsWithHeader = () => (
  <>
    <MainHeader />
    <MainHeaderConfigSpy />
    <ContractDetails />
  </>
)

const renderPage = (
  tab: ContractDetailsTabsOptionsEnum = ContractDetailsTabsOptionsEnum.overview,
  section?: string,
  mocks: MockedResponse[] = [detailsQueryMock],
) => {
  const sectionSuffix = section ? `/${section}` : ''

  window.history.pushState({}, '', `/contracts/contract-1/${tab}${sectionSuffix}`)

  return rtlRender(<ContractDetailsWithHeader />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={mocks}
        useParams={section ? { id: 'contract-1', tab, section } : { id: 'contract-1', tab }}
      >
        {children}
      </AllTheProviders>
    ),
  })
}

describe('ContractDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
    mockCanTerminateContract.mockReturnValue(true)
    mockCanEditContract.mockReturnValue(true)
    mockIsPremium = true
  })

  it('registers every protected contract details route', () => {
    const route = objectDetailsRoutes.find(
      ({ path }) => Array.isArray(path) && path.includes(CONTRACT_DETAILS_ROUTE),
    )

    expect(CONTRACT_DETAILS_ROUTE).toBe('/contracts/:id')
    expect(CONTRACT_DETAILS_TAB_ROUTE).toBe('/contracts/:id/:tab')
    expect(CONTRACT_DETAILS_SECTION_ROUTE).toBe('/contracts/:id/overview/:section')
    expect(route).toEqual(
      expect.objectContaining({
        path: [CONTRACT_DETAILS_ROUTE, CONTRACT_DETAILS_TAB_ROUTE, CONTRACT_DETAILS_SECTION_ROUTE],
        private: true,
        permissions: ['contractsView'],
        featureFlag: FeatureFlagEnum.ProductCatalog,
      }),
    )
  })

  it('uses the plan name fallback and displays the external ID', async () => {
    await act(() => renderPage())

    expect(await screen.findByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)).toHaveTextContent(
      'Enterprise plan',
    )
    expect(screen.getByTestId(ENTITY_SECTION_METADATA_TEST_ID)).toHaveTextContent(
      'external-contract-1',
    )
  })

  it('shows the external ID in the header with a copy button, like the other details pages', async () => {
    await act(() => renderPage())

    const metadata = await screen.findByTestId(ENTITY_SECTION_METADATA_TEST_ID)

    expect(within(metadata).getByTestId(TYPOGRAPHY_WITH_COPY_BUTTON_TEST_ID)).toBeInTheDocument()
  })

  it('copies the external ID from the header action', async () => {
    await act(() => renderPage())

    await userEvent.click(await screen.findByTestId(CONTRACT_DETAILS_ACTIONS_TEST_ID))
    await userEvent.click(screen.getByTestId(CONTRACT_DETAILS_COPY_ID_TEST_ID))

    expect(mockCopyContractExternalId).toHaveBeenCalledWith('external-contract-1')
  })

  it('opens the shared lifecycle dialog for an active contract', async () => {
    await act(() => renderPage())

    await userEvent.click(await screen.findByTestId(CONTRACT_DETAILS_ACTIONS_TEST_ID))
    await userEvent.click(screen.getByTestId(CONTRACT_DETAILS_TERMINATE_TEST_ID))

    expect(mockOpenTerminateContractDialog).toHaveBeenCalledWith(contractFixture)
  })

  it('hides the lifecycle action without contractsUpdate permission', async () => {
    mockCanTerminateContract.mockReturnValue(false)

    await act(() => renderPage())

    await userEvent.click(await screen.findByTestId(CONTRACT_DETAILS_ACTIONS_TEST_ID))

    expect(screen.queryByTestId(CONTRACT_DETAILS_TERMINATE_TEST_ID)).not.toBeInTheDocument()
    expect(screen.getByTestId(CONTRACT_DETAILS_COPY_ID_TEST_ID)).toBeInTheDocument()
  })

  it.each([ContractStatusEnum.Canceled, ContractStatusEnum.Terminated])(
    'hides the lifecycle action for a %s contract',
    async (status) => {
      const terminalContract = { ...contractFixture, status }
      const terminalMock = {
        request: detailsQueryMock.request,
        result: { data: { contract: terminalContract } },
      }

      await act(() =>
        renderPage(ContractDetailsTabsOptionsEnum.overview, undefined, [terminalMock]),
      )

      await userEvent.click(await screen.findByTestId(CONTRACT_DETAILS_ACTIONS_TEST_ID))

      expect(screen.queryByTestId(CONTRACT_DETAILS_TERMINATE_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(CONTRACT_DETAILS_CANCEL_TEST_ID)).not.toBeInTheDocument()
    },
  )

  it('shows the publish action between copy and cancel for a draft contract', async () => {
    const draftContract = { ...contractFixture, status: ContractStatusEnum.Draft }
    const draftMock = {
      request: detailsQueryMock.request,
      result: { data: { contract: draftContract } },
    }

    await act(() => renderPage(ContractDetailsTabsOptionsEnum.overview, undefined, [draftMock]))

    await userEvent.click(await screen.findByTestId(CONTRACT_DETAILS_ACTIONS_TEST_ID))

    const dropdownItems = screen.getAllByTestId(
      new RegExp(
        `^(${CONTRACT_DETAILS_COPY_ID_TEST_ID}|${CONTRACT_DETAILS_PUBLISH_TEST_ID}|${CONTRACT_DETAILS_CANCEL_TEST_ID})$`,
      ),
    )

    expect(dropdownItems.map((item) => item.dataset.test)).toEqual([
      CONTRACT_DETAILS_COPY_ID_TEST_ID,
      CONTRACT_DETAILS_PUBLISH_TEST_ID,
      CONTRACT_DETAILS_CANCEL_TEST_ID,
    ])

    expect(
      screen.getByTestId(CONTRACT_DETAILS_COPY_ID_TEST_ID).querySelector('svg'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByTestId(CONTRACT_DETAILS_CANCEL_TEST_ID).querySelector('svg'),
    ).not.toBeInTheDocument()

    await userEvent.click(screen.getByTestId(CONTRACT_DETAILS_PUBLISH_TEST_ID))

    expect(mockPublishContract).toHaveBeenCalledWith('contract-1')
  })

  it('keeps the dropdown open while publish is pending, closes it once it settles', async () => {
    const draftContract = { ...contractFixture, status: ContractStatusEnum.Draft }
    const draftMock = {
      request: detailsQueryMock.request,
      result: { data: { contract: draftContract } },
    }
    let resolvePublish: () => void = () => {}

    mockPublishContract.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolvePublish = resolve
        }),
    )

    await act(() => renderPage(ContractDetailsTabsOptionsEnum.overview, undefined, [draftMock]))

    await userEvent.click(await screen.findByTestId(CONTRACT_DETAILS_ACTIONS_TEST_ID))
    await userEvent.click(screen.getByTestId(CONTRACT_DETAILS_PUBLISH_TEST_ID))

    expect(screen.getByTestId(CONTRACT_DETAILS_PUBLISH_TEST_ID)).toBeInTheDocument()

    await act(async () => {
      resolvePublish()
    })

    await waitFor(() => {
      expect(screen.queryByTestId(CONTRACT_DETAILS_PUBLISH_TEST_ID)).not.toBeInTheDocument()
    })
  })

  it('hides the publish action for a non-draft contract', async () => {
    await act(() => renderPage())

    await userEvent.click(await screen.findByTestId(CONTRACT_DETAILS_ACTIONS_TEST_ID))

    expect(screen.queryByTestId(CONTRACT_DETAILS_PUBLISH_TEST_ID)).not.toBeInTheDocument()
  })

  it('shows the cancel action and unlocks rate cards for a draft contract', async () => {
    const draftContract = { ...contractFixture, status: ContractStatusEnum.Draft }
    const draftMock = {
      request: detailsQueryMock.request,
      result: { data: { contract: draftContract } },
    }

    await act(() => renderPage(ContractDetailsTabsOptionsEnum.overview, undefined, [draftMock]))

    await userEvent.click(await screen.findByTestId(CONTRACT_DETAILS_ACTIONS_TEST_ID))

    expect(screen.getByTestId(CONTRACT_DETAILS_CANCEL_TEST_ID)).toBeInTheDocument()
    expect(screen.queryByTestId(CONTRACT_DETAILS_TERMINATE_TEST_ID)).not.toBeInTheDocument()
    expect(mockContractDetailsOverview).toHaveBeenCalledWith(
      expect.objectContaining({ isRateCardsLocked: false }),
    )
  })

  it('keeps rate cards locked for an active contract', async () => {
    await act(() => renderPage())

    expect(mockContractDetailsOverview).toHaveBeenCalledWith(
      expect.objectContaining({ isRateCardsLocked: true }),
    )
  })

  it('shows usage and premium activity-log tabs', async () => {
    await act(() => renderPage())

    expect(await screen.findByText('text_1725983967306cf8dwr2r4u2')).toBeInTheDocument()
    expect(screen.getByText('text_1747314141347qq6rasuxisl')).toBeInTheDocument()
  })

  it('renders the activity logs of the contract in the activity-log tab', async () => {
    await act(() => renderPage(ContractDetailsTabsOptionsEnum.activityLogs))

    expect(await screen.findByTestId('contract-activity-logs')).toHaveTextContent('contract-1')
  })

  it('hides activity logs without premium and without audit-log permission', async () => {
    mockIsPremium = false
    mockHasPermissions.mockImplementation(
      (permissions: Array<keyof TMembershipPermissions>) => !permissions.includes('auditLogsView'),
    )

    await act(() => renderPage())

    expect(await screen.findByText('text_1725983967306cf8dwr2r4u2')).toBeInTheDocument()
    expect(screen.queryByText('text_1747314141347qq6rasuxisl')).not.toBeInTheDocument()
  })

  it("does not flash the Overview tab's content when deep-linking straight to Usage before the contract query resolves", async () => {
    renderPage(ContractDetailsTabsOptionsEnum.usage)

    expect(screen.queryByTestId('contract-overview')).not.toBeInTheDocument()
    expect(screen.queryByTestId('contract-usage-section')).not.toBeInTheDocument()

    expect(await screen.findByTestId('contract-usage-section')).toBeInTheDocument()
  })

  it('matches the base overview route and nested overview sections', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(mainHeaderConfigSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          tabs: expect.arrayContaining([
            expect.objectContaining({
              title: 'text_628cf761cbe6820138b8f2e4',
              match: [
                '/contracts/contract-1',
                '/contracts/contract-1/overview',
                '/contracts/contract-1/overview/:section',
              ],
            }),
          ]),
        }),
      )
    })
  })

  it.each([
    {
      scenario: 'the API returns a not-found error',
      mock: {
        request: { query: GetContractForDetailsDocument, variables: { id: 'contract-1' } },
        result: {
          errors: [
            {
              message: 'Resource not found',
              extensions: { code: 'not_found' },
            },
          ],
        },
      },
    },
    {
      scenario: 'the API returns a null contract',
      mock: {
        request: { query: GetContractForDetailsDocument, variables: { id: 'contract-1' } },
        result: { data: { contract: null } },
      },
    },
  ])('redirects to the contracts list when $scenario', async ({ mock }) => {
    await act(() =>
      renderPage(ContractDetailsTabsOptionsEnum.overview, undefined, [mock] as MockedResponse[]),
    )

    await waitFor(() => {
      expect(testMockNavigateFn).toHaveBeenCalledWith('/contracts', { replace: true })
    })
  })
  describe('GIVEN an active contract open for wallet credit', () => {
    describe('WHEN only its end date moves into the past on the same page', () => {
      it('THEN should pass the closed top-up state to the overview tab', async () => {
        const completeContractMock = {
          request: detailsQueryMock.request,
          result: { data: { contract: { ...contractFixture, currency: CurrencyEnum.Usd } } },
        }
        let apolloClient: ApolloClient<object> | undefined
        const ApolloClientCapture = (): null => {
          apolloClient = useApolloClient()
          return null
        }

        window.history.pushState({}, '', '/contracts/contract-1/overview')
        await act(() =>
          rtlRender(
            <>
              <ContractDetailsWithHeader />
              <ApolloClientCapture />
            </>,
            {
              wrapper: ({ children }) => (
                <AllTheProviders
                  forceTypenames
                  mocks={[completeContractMock]}
                  useParams={{ id: 'contract-1', tab: ContractDetailsTabsOptionsEnum.overview }}
                >
                  {children}
                </AllTheProviders>
              ),
            },
          ),
        )

        await waitFor(() =>
          expect(mockContractDetailsOverview).toHaveBeenLastCalledWith(
            expect.objectContaining({ isWalletTopUpOpen: true }),
          ),
        )

        act(() => {
          apolloClient?.cache.modify({
            id: apolloClient.cache.identify({ __typename: 'Contract', id: 'contract-1' }),
            fields: { endedAt: () => '2020-01-01T00:00:00Z' },
          })
        })

        await waitFor(() =>
          expect(mockContractDetailsOverview).toHaveBeenLastCalledWith(
            expect.objectContaining({ isWalletTopUpOpen: false }),
          ),
        )
      })
    })
  })
})
