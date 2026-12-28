import { ApolloClient, ApolloProvider, InMemoryCache } from '@apollo/client'
import { MockLink } from '@apollo/client/testing'
import { act, render, RenderResult, screen, waitFor } from '@testing-library/react'
import { ComponentProps } from 'react'

import {
  FeatureFlagEnum,
  GetContractAlertsCountForOverviewNavDocument,
  useGetContractWalletsCountForOverviewNavQuery,
} from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { ContractDetailsOverview } from '../ContractDetailsOverview'
import { ContractWalletsSection } from '../ContractWalletsSection'

const OVERVIEW_SECTION_TEST_ID = 'mock-overview-section'
const ALERTS_SECTION_TEST_ID = 'mock-alerts-section'
const WALLETS_SECTION_TEST_ID = 'mock-wallets-section'

const mockNavProps = jest.fn()
const mockAlertsSectionProps = jest.fn()
let mockIsPremium = true
let mockSection = 'alerts'
let mockEnabledFeatureFlags: FeatureFlagEnum[] = [FeatureFlagEnum.CatalogWallets]
const mockHasPermissions = jest.fn()
const mockWalletsCountQuery = jest.fn()
const mockWalletsSection = jest.fn<JSX.Element, [ComponentProps<typeof ContractWalletsSection>]>(
  () => <div data-test="mock-wallets-section" />,
)

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => ({ id: 'contract-1', section: mockSection }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium }),
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    hasFeatureFlag: (flag: FeatureFlagEnum) => mockEnabledFeatureFlags.includes(flag),
  }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetContractWalletsCountForOverviewNavQuery: (
    options: Parameters<typeof useGetContractWalletsCountForOverviewNavQuery>[0],
  ) => mockWalletsCountQuery(options),
}))

jest.mock('../ContractWalletsSection', () => ({
  ContractWalletsSection: (props: ComponentProps<typeof ContractWalletsSection>) =>
    mockWalletsSection(props),
}))

jest.mock('../ContractOverviewNav', () => ({
  ContractOverviewNav: (props: Record<string, unknown>) => {
    mockNavProps(props)

    return null
  },
}))

jest.mock('../ContractOverviewSection', () => ({
  ContractOverviewSection: () => <div data-test="mock-overview-section" />,
}))

jest.mock('../ContractRateCardsSection', () => ({
  ContractRateCardsSection: () => null,
}))

jest.mock('../ContractAlertsSection', () => ({
  ContractAlertsSection: (props: Record<string, unknown>) => {
    mockAlertsSectionProps(props)

    return <div data-test="mock-alerts-section" />
  },
}))

const buildCountMock = (onRequest: jest.Mock): TestMocksType[number] => ({
  request: {
    query: GetContractAlertsCountForOverviewNavDocument,
    variables: { contractId: 'contract-1' },
  },
  result: () => {
    onRequest()

    return {
      data: {
        contractAlerts: {
          __typename: 'ContractAlertCollection',
          metadata: { __typename: 'CollectionMetadata', totalCount: 7 },
        },
      },
    }
  },
})

const grantPermissions = (granted: string[]): void => {
  mockHasPermissions.mockImplementation((permissions: string[]) =>
    permissions.every((permission) => granted.includes(permission)),
  )
}

const renderOverview = (
  mocks: TestMocksType,
  { isAlertsReadOnly = false, isWalletTopUpOpen = false } = {},
): RenderResult =>
  render(
    <AllTheProviders mocks={mocks}>
      <ContractDetailsOverview
        currency={undefined}
        isRateCardsLocked={false}
        isAlertsReadOnly={isAlertsReadOnly}
        isWalletTopUpOpen={isWalletTopUpOpen}
      />
    </AllTheProviders>,
  )

const flushRequests = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

describe('ContractDetailsOverview', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockIsPremium = true
    mockSection = 'alerts'
    mockEnabledFeatureFlags = [FeatureFlagEnum.CatalogWallets]
    grantPermissions(['contractsView'])
    mockWalletsCountQuery.mockReturnValue({
      data: { contractWallets: { metadata: { totalCount: 4 } } },
      loading: false,
    })
  })

  describe('GIVEN the alerts section is requested by URL', () => {
    describe('WHEN the user is premium', () => {
      it('THEN should render the alerts section and pass the count to the nav', async () => {
        const onRequest = jest.fn()

        renderOverview([buildCountMock(onRequest)])

        expect(screen.getByTestId(ALERTS_SECTION_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(OVERVIEW_SECTION_TEST_ID)).not.toBeInTheDocument()

        await waitFor(() =>
          expect(mockNavProps).toHaveBeenLastCalledWith(
            expect.objectContaining({ activeSection: 'alerts', alertsCount: 7 }),
          ),
        )
        expect(onRequest).toHaveBeenCalled()
      })
    })

    describe('WHEN the section is not an overview section', () => {
      it('THEN should fall back to the contract overview section', () => {
        mockSection = 'unknown'

        renderOverview([buildCountMock(jest.fn())])

        expect(screen.getByTestId(OVERVIEW_SECTION_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(ALERTS_SECTION_TEST_ID)).not.toBeInTheDocument()
        expect(mockNavProps).toHaveBeenLastCalledWith(
          expect.objectContaining({ activeSection: 'contract-overview' }),
        )
      })
    })

    describe('WHEN the count is refetched under the app default fetch policies', () => {
      it('THEN should keep it out of the Apollo cache', async () => {
        const onRequest = jest.fn()
        const countMock = buildCountMock(onRequest)
        const cache = new InMemoryCache()
        const client = new ApolloClient({
          cache,
          link: new MockLink([countMock, countMock]),
          defaultOptions: {
            watchQuery: {
              fetchPolicy: 'cache-and-network',
              nextFetchPolicy: 'cache-first',
              errorPolicy: 'all',
            },
          },
        })

        render(
          <AllTheProviders>
            <ApolloProvider client={client}>
              <ContractDetailsOverview
                currency={undefined}
                isRateCardsLocked={false}
                isAlertsReadOnly={false}
                isWalletTopUpOpen={false}
              />
            </ApolloProvider>
          </AllTheProviders>,
        )
        await waitFor(() => expect(onRequest).toHaveBeenCalledTimes(1))
        await waitFor(() =>
          expect(mockNavProps).toHaveBeenLastCalledWith(
            expect.objectContaining({ alertsCount: 7 }),
          ),
        )

        await act(async () => {
          await client.refetchQueries({ include: ['getContractAlertsCountForOverviewNav'] })
        })

        expect(onRequest).toHaveBeenCalledTimes(2)

        const cachedRootFields = Object.keys(cache.extract().ROOT_QUERY ?? {})

        expect(cachedRootFields.filter((field) => field.startsWith('contractAlerts'))).toEqual([])
      })
    })

    describe('WHEN the user is not premium', () => {
      it('THEN should skip the count query', async () => {
        mockIsPremium = false
        const onRequest = jest.fn()

        renderOverview([buildCountMock(onRequest)])

        await flushRequests()
        expect(onRequest).not.toHaveBeenCalled()
        expect(mockNavProps).toHaveBeenLastCalledWith(
          expect.objectContaining({ alertsCount: undefined }),
        )
      })
    })

    describe('WHEN the contract alerts are read-only', () => {
      it('THEN should forward isReadOnly to the alerts section', () => {
        renderOverview([buildCountMock(jest.fn())], { isAlertsReadOnly: true })

        expect(mockAlertsSectionProps).toHaveBeenLastCalledWith(
          expect.objectContaining({ contractId: 'contract-1', isReadOnly: true }),
        )
      })
    })
  })

  describe('GIVEN the wallets section', () => {
    describe('WHEN the organization has the catalog wallets flag and the member has contractsView', () => {
      it('THEN should fetch the count and pass a visible wallets entry to the nav', () => {
        mockSection = 'contract-overview'

        renderOverview([buildCountMock(jest.fn())])

        expect(mockWalletsCountQuery).toHaveBeenLastCalledWith(
          expect.objectContaining({ variables: { contractId: 'contract-1' }, skip: false }),
        )
        expect(mockNavProps).toHaveBeenLastCalledWith(
          expect.objectContaining({ wallets: { isVisible: true, count: 4, loading: false } }),
        )
      })

      it('THEN should render the wallets section from the URL with the contract rules', () => {
        mockSection = 'wallets'

        renderOverview([buildCountMock(jest.fn())], {
          isAlertsReadOnly: false,
          isWalletTopUpOpen: true,
        })

        expect(screen.getByTestId(WALLETS_SECTION_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(OVERVIEW_SECTION_TEST_ID)).not.toBeInTheDocument()
        expect(mockWalletsSection).toHaveBeenLastCalledWith(
          expect.objectContaining({
            contractId: 'contract-1',
            isReadOnly: false,
            isTopUpOpen: true,
          }),
        )
        expect(mockNavProps).toHaveBeenLastCalledWith(
          expect.objectContaining({ activeSection: 'wallets' }),
        )
      })

      it('THEN should forward a read-only section with top-up closed for a terminated contract', () => {
        mockSection = 'wallets'

        renderOverview([buildCountMock(jest.fn())], {
          isAlertsReadOnly: true,
          isWalletTopUpOpen: false,
        })

        expect(mockWalletsSection).toHaveBeenLastCalledWith(
          expect.objectContaining({ isReadOnly: true, isTopUpOpen: false }),
        )
      })
    })

    describe.each([
      ['the catalog wallets flag is off', [], ['contractsView']],
      ['the member lacks contractsView', [FeatureFlagEnum.CatalogWallets], []],
    ])('WHEN %s', (_, featureFlags, granted) => {
      beforeEach(() => {
        mockEnabledFeatureFlags = featureFlags
        grantPermissions(granted)
      })

      it('THEN should hide the wallets entry and skip the count query', () => {
        mockSection = 'contract-overview'

        renderOverview([buildCountMock(jest.fn())])

        expect(mockWalletsCountQuery).toHaveBeenLastCalledWith(
          expect.objectContaining({ skip: true }),
        )
        expect(mockNavProps).toHaveBeenLastCalledWith(
          expect.objectContaining({ wallets: { isVisible: false } }),
        )
      })

      it('THEN should fall back to the contract overview section on the wallets URL', () => {
        mockSection = 'wallets'

        renderOverview([buildCountMock(jest.fn())])

        expect(screen.getByTestId(OVERVIEW_SECTION_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(WALLETS_SECTION_TEST_ID)).not.toBeInTheDocument()
        expect(mockWalletsSection).not.toHaveBeenCalled()
        expect(mockNavProps).toHaveBeenLastCalledWith(
          expect.objectContaining({ activeSection: 'contract-overview' }),
        )
      })
    })
  })
})
