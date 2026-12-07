import { ApolloClient, ApolloProvider, InMemoryCache } from '@apollo/client'
import { MockLink } from '@apollo/client/testing'
import { act, render, RenderResult, screen, waitFor } from '@testing-library/react'

import { GetContractAlertsCountForOverviewNavDocument } from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { ContractDetailsOverview } from '../ContractDetailsOverview'

const OVERVIEW_SECTION_TEST_ID = 'mock-overview-section'
const ALERTS_SECTION_TEST_ID = 'mock-alerts-section'

const mockHasFeatureFlag = jest.fn()
const mockNavProps = jest.fn()
const mockAlertsSectionProps = jest.fn()
let mockIsPremium = true
let mockSection = 'alerts'
let mockOrganization: { id: string } | undefined = { id: 'organization-1' }

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => ({ id: 'contract-1', section: mockSection }),
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    hasFeatureFlag: mockHasFeatureFlag,
    organization: mockOrganization,
  }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium }),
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

const renderOverview = (mocks: TestMocksType, { isAlertsReadOnly = false } = {}): RenderResult =>
  render(
    <AllTheProviders mocks={mocks}>
      <ContractDetailsOverview
        currency={undefined}
        isRateCardsLocked={false}
        isAlertsReadOnly={isAlertsReadOnly}
      />
    </AllTheProviders>,
  )

const flushRequests = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

describe('ContractDetailsOverview', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockIsPremium = true
    mockSection = 'alerts'
    mockOrganization = { id: 'organization-1' }
  })

  describe('GIVEN the organization has not resolved yet', () => {
    describe('WHEN the alerts section is requested by URL', () => {
      it('THEN should render neither section nor query the count', async () => {
        // `hasFeatureFlag` answers false while the organization loads: without the guard
        // the contract overview rendered and fetched before the alerts section took over.
        mockOrganization = undefined
        mockHasFeatureFlag.mockReturnValue(false)
        const onRequest = jest.fn()

        renderOverview([buildCountMock(onRequest)])

        expect(screen.queryByTestId(OVERVIEW_SECTION_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(ALERTS_SECTION_TEST_ID)).not.toBeInTheDocument()
        expect(mockNavProps).not.toHaveBeenCalled()

        await flushRequests()
        expect(onRequest).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the contract_alerts flag is off', () => {
    describe('WHEN the alerts section is requested by URL', () => {
      it('THEN should fall back to the overview section and skip the count query', async () => {
        mockHasFeatureFlag.mockReturnValue(false)
        const onRequest = jest.fn()

        renderOverview([buildCountMock(onRequest)])

        expect(screen.getByTestId(OVERVIEW_SECTION_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(ALERTS_SECTION_TEST_ID)).not.toBeInTheDocument()
        expect(mockNavProps).toHaveBeenLastCalledWith(
          expect.objectContaining({ isAlertsEnabled: false, activeSection: 'contract-overview' }),
        )

        await flushRequests()
        expect(onRequest).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the contract_alerts flag is on', () => {
    beforeEach(() => {
      mockHasFeatureFlag.mockReturnValue(true)
    })

    describe('WHEN the user is premium', () => {
      it('THEN should render the alerts section and pass the count to the nav', async () => {
        const onRequest = jest.fn()

        renderOverview([buildCountMock(onRequest)])

        expect(screen.getByTestId(ALERTS_SECTION_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(OVERVIEW_SECTION_TEST_ID)).not.toBeInTheDocument()

        await waitFor(() =>
          expect(mockNavProps).toHaveBeenLastCalledWith(
            expect.objectContaining({ isAlertsEnabled: true, alertsCount: 7 }),
          ),
        )
        expect(onRequest).toHaveBeenCalled()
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
})
