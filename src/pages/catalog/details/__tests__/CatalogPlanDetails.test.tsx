import { ApolloClient, DefaultOptions, useApolloClient } from '@apollo/client'
import { act, render as rtlRender, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useMainHeaderReader } from '~/components/MainHeader/MainHeaderContext'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { COPY_TO_PRODUCTION_ACTION_TEST_ID } from '~/components/sandbox/useCopyToProduction'
import { CatalogPlanDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  CopyToProductionItemTypeEnum,
  CurrencyEnum,
  GetCatalogPlanForDetailsDocument,
} from '~/generated/graphql'
import { TMembershipPermissions } from '~/hooks/usePermissions'
import { AllTheProviders, testMockNavigateFn, TestMocksType } from '~/test-utils'

import CatalogPlanActivityLogs from '../CatalogPlanActivityLogs'
import type { CatalogPlanContracts } from '../CatalogPlanContracts'
import CatalogPlanDetails from '../CatalogPlanDetails'
import type { CatalogPlanDetailsOverview } from '../CatalogPlanDetailsOverview'

const EDIT_PLAN_KEY = 'text_1789030049528hmelti5lsxj'
const DELETE_PLAN_KEY = 'text_1789030049528pjeaakmg1nc'
const OVERVIEW_TAB_KEY = 'text_628cf761cbe6820138b8f2e4'
const CONTRACTS_TAB_KEY = 'text_17891318128636r6g9igqqeq'
const ACTIVITY_LOGS_TAB_KEY = 'text_1747314141347qq6rasuxisl'
const PLANS_BREADCRUMB_KEY = 'text_62442e40cea25600b0b6d85a'
const PLAN_BREADCRUMB_KEY = 'text_1789030049530nkyhqgwxpkt'

const mockOpenCatalogPlanDrawer = jest.fn()
const mockOpenDeleteCatalogPlanDialog = jest.fn()
const mockHasPermissions = jest.fn()
let mockIsPremium = true
const mockCopyToProduction = jest.fn()
let mockCanCopyToProduction = false

jest.mock('~/components/sandbox/useCopyToProduction', () => ({
  ...jest.requireActual('~/components/sandbox/useCopyToProduction'),
  useCopyToProduction: () => ({
    canCopyToProduction: mockCanCopyToProduction,
    copyToProduction: mockCopyToProduction,
  }),
}))

jest.mock('~/pages/catalog/drawers/catalogPlan/useCatalogPlanDrawer', () => ({
  useCatalogPlanDrawer: () => ({ openDrawer: mockOpenCatalogPlanDrawer }),
}))

jest.mock('~/pages/catalog/dialogs/useDeleteCatalogPlanDialog', () => ({
  useDeleteCatalogPlanDialog: () => ({
    openDeleteCatalogPlanDialog: mockOpenDeleteCatalogPlanDialog,
  }),
}))

jest.mock('../CatalogPlanDetailsOverview', () => ({
  CatalogPlanDetailsOverview: ({
    metadata,
    hasError,
  }: ComponentProps<typeof CatalogPlanDetailsOverview>) => (
    <div
      data-test="overview-tab"
      data-metadata-count={metadata?.length}
      data-has-error={String(hasError)}
    />
  ),
}))

const mockContractsProps = jest.fn()

jest.mock('../CatalogPlanContracts', () => ({
  CatalogPlanContracts: (props: ComponentProps<typeof CatalogPlanContracts>) => {
    mockContractsProps(props)
    return <div data-test="contracts-tab" />
  },
}))

const mockActivityLogsProps = jest.fn()

jest.mock('../CatalogPlanActivityLogs', () => ({
  __esModule: true,
  default: (props: ComponentProps<typeof CatalogPlanActivityLogs>) => {
    mockActivityLogsProps(props)
    return <div data-test="activity-logs-tab" />
  },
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

const catalogPlanFixture = {
  __typename: 'CatalogPlan',
  id: 'plan-1',
  name: 'Premium',
  code: 'premium',
  currency: CurrencyEnum.Usd,
  description: 'A premium plan',
  invoiceDisplayName: 'Premium invoice name',
  appliedRateCardsCount: 2,
  attachedToContracts: false,
  metadata: [{ __typename: 'ItemMetadata', key: 'region', value: 'eu' }],
}

const detailsQueryMock = {
  request: { query: GetCatalogPlanForDetailsDocument, variables: { id: 'plan-1' } },
  result: { data: { catalogPlan: catalogPlanFixture } },
}

const mainHeaderConfigSpy = jest.fn()

const MainHeaderConfigSpy = (): null => {
  const { config } = useMainHeaderReader()

  mainHeaderConfigSpy(config)
  return null
}

let capturedApolloClient: ApolloClient<object> | undefined

const ApolloClientSpy = (): null => {
  capturedApolloClient = useApolloClient()
  return null
}

const getCapturedApolloClient = (): ApolloClient<object> => {
  if (!capturedApolloClient) throw new Error('Apollo client was not captured')

  return capturedApolloClient
}

const CatalogPlanDetailsWithHeader = () => (
  <>
    <MainHeader />
    <MainHeaderConfigSpy />
    <ApolloClientSpy />
    <CatalogPlanDetails />
  </>
)

const renderPage = (
  tab: CatalogPlanDetailsTabsOptionsEnum = CatalogPlanDetailsTabsOptionsEnum.overview,
  section?: string,
  mocks: TestMocksType = [detailsQueryMock],
  defaultOptions?: DefaultOptions,
) => {
  const sectionSuffix = section ? `/${section}` : ''

  window.history.pushState({}, '', `/plan-pricing/plan-1/${tab}${sectionSuffix}`)

  return rtlRender(<CatalogPlanDetailsWithHeader />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={mocks}
        defaultOptions={defaultOptions}
        useParams={
          section ? { catalogPlanId: 'plan-1', tab, section } : { catalogPlanId: 'plan-1', tab }
        }
      >
        {children}
      </AllTheProviders>
    ),
  })
}

describe('CatalogPlanDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
    mockIsPremium = true
  })

  it('displays the plan name and code in the header once loaded', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
        'Premium',
      )
    })
    expect(screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)[0]).toHaveTextContent('premium')
  })

  it('renders the plans breadcrumb link and the static grey plan crumb', async () => {
    await act(() => renderPage())

    const plansCrumb = await screen.findByRole('link', { name: PLANS_BREADCRUMB_KEY })

    expect(plansCrumb).toHaveAttribute('href', '/plan-pricing')
    expect(screen.queryByRole('link', { name: PLAN_BREADCRUMB_KEY })).not.toBeInTheDocument()
    expect(screen.getByText(PLAN_BREADCRUMB_KEY)).toBeInTheDocument()
  })

  it('shows the overview, contracts and activity logs tabs for a premium user', async () => {
    await act(() => renderPage())

    expect(await screen.findByText(OVERVIEW_TAB_KEY)).toBeInTheDocument()
    expect(screen.getByText(CONTRACTS_TAB_KEY)).toBeInTheDocument()
    expect(screen.getByText(ACTIVITY_LOGS_TAB_KEY)).toBeInTheDocument()
  })

  it('hides the activity logs tab without premium', async () => {
    mockIsPremium = false

    await act(() => renderPage())

    expect(await screen.findByText(OVERVIEW_TAB_KEY)).toBeInTheDocument()
    expect(screen.queryByText(ACTIVITY_LOGS_TAB_KEY)).not.toBeInTheDocument()
  })

  // The contracts query is gated on `contracts:view` server-side, so an ungated tab
  // would open onto a `forbidden` error.
  it('hides the contracts tab without the contracts view permission', async () => {
    mockHasPermissions.mockImplementation(
      (permissions: Array<keyof TMembershipPermissions>) => !permissions.includes('contractsView'),
    )

    await act(() => renderPage())

    expect(await screen.findByText(OVERVIEW_TAB_KEY)).toBeInTheDocument()
    expect(screen.queryByText(CONTRACTS_TAB_KEY)).not.toBeInTheDocument()
  })

  it('renders the overview tab content', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getByTestId('overview-tab')).toBeInTheDocument()
    })
  })

  it('renders the contracts tab content scoped to the plan code', async () => {
    await act(() => renderPage(CatalogPlanDetailsTabsOptionsEnum.contracts))

    await waitFor(() => {
      expect(mockContractsProps).toHaveBeenCalledWith(
        expect.objectContaining({ planCode: 'premium' }),
      )
    })
  })

  it('renders the activity logs tab content scoped to the plan', async () => {
    await act(() => renderPage(CatalogPlanDetailsTabsOptionsEnum.activityLogs))

    await waitFor(() => {
      expect(mockActivityLogsProps).toHaveBeenCalledWith({ catalogPlanId: 'plan-1' })
    })
  })

  // Content only: the tab-content fallback (first visible tab) can mask a broken `match` array.
  it('renders the overview content on a nested rate-cards section URL', async () => {
    await act(() => renderPage(CatalogPlanDetailsTabsOptionsEnum.overview, 'rate-cards'))

    await waitFor(() => {
      expect(screen.getByTestId('overview-tab')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('contracts-tab')).not.toBeInTheDocument()
  })

  // That fallback happens to land on overview regardless of `match` (it's tab 0), so this
  // asserts the literal array instead of relying on which content renders.
  it('covers both the bare overview link and its nested sections in match', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(mainHeaderConfigSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          tabs: expect.arrayContaining([
            expect.objectContaining({
              title: OVERVIEW_TAB_KEY,
              match: ['/plan-pricing/plan-1/overview', '/plan-pricing/plan-1/overview/:section'],
            }),
          ]),
        }),
      )
    })
  })

  it('pushes a new header config when only the code changes', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(mainHeaderConfigSpy).toHaveBeenCalledWith(
        expect.objectContaining({ snapshotKey: expect.stringContaining('premium') }),
      )
    })

    act(() => {
      const client = getCapturedApolloClient()
      const catalogPlanCacheId = client.cache.identify({ __typename: 'CatalogPlan', id: 'plan-1' })

      client.cache.modify({
        id: catalogPlanCacheId,
        fields: { code: () => 'premium-v2' },
      })
    })

    await waitFor(() => {
      expect(mainHeaderConfigSpy).toHaveBeenCalledWith(
        expect.objectContaining({ snapshotKey: expect.stringContaining('premium-v2') }),
      )
    })
  })

  it('pushes a new header config when the metadata changes', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(mainHeaderConfigSpy).toHaveBeenCalledWith(
        expect.objectContaining({ snapshotKey: expect.stringContaining('region') }),
      )
    })

    act(() => {
      const client = getCapturedApolloClient()
      const catalogPlanCacheId = client.cache.identify({ __typename: 'CatalogPlan', id: 'plan-1' })

      client.cache.modify({
        id: catalogPlanCacheId,
        fields: { metadata: () => [{ __typename: 'ItemMetadata', key: 'tier', value: 'gold' }] },
      })
    })

    await waitFor(() => {
      expect(mainHeaderConfigSpy).toHaveBeenCalledWith(
        expect.objectContaining({ snapshotKey: expect.stringContaining('tier') }),
      )
    })
  })

  it('passes the loaded metadata and no error to the overview', async () => {
    await act(() => renderPage())

    await waitFor(() =>
      expect(screen.getByTestId('overview-tab')).toHaveAttribute('data-metadata-count', '1'),
    )
    expect(screen.getByTestId('overview-tab')).toHaveAttribute('data-has-error', 'false')
  })

  it('keeps the cached metadata and no error on the overview when a reload over the cache fails', async () => {
    let view: ReturnType<typeof renderPage> | undefined

    await act(async () => {
      view = renderPage(
        CatalogPlanDetailsTabsOptionsEnum.overview,
        undefined,
        [
          detailsQueryMock,
          {
            request: { query: GetCatalogPlanForDetailsDocument, variables: { id: 'plan-1' } },
            error: new Error('network down'),
          },
        ],
        { watchQuery: { fetchPolicy: 'cache-and-network', errorPolicy: 'all' } },
      )
    })
    await waitFor(() =>
      expect(screen.getByTestId('overview-tab')).toHaveAttribute('data-metadata-count', '1'),
    )

    act(() => {
      view?.rerender(<CatalogPlanDetailsWithHeader key="remount" />)
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(screen.getByTestId('overview-tab')).toHaveAttribute('data-has-error', 'false')
    expect(screen.getByTestId('overview-tab')).toHaveAttribute('data-metadata-count', '1')
  })

  it('passes hasError and no metadata to the overview when the details query fails', async () => {
    await act(() =>
      renderPage(CatalogPlanDetailsTabsOptionsEnum.overview, undefined, [
        {
          request: { query: GetCatalogPlanForDetailsDocument, variables: { id: 'plan-1' } },
          error: new Error('network down'),
        },
      ]),
    )

    await waitFor(() =>
      expect(screen.getByTestId('overview-tab')).toHaveAttribute('data-has-error', 'true'),
    )
    expect(screen.getByTestId('overview-tab')).not.toHaveAttribute('data-metadata-count')
  })

  it('opens the edit drawer with the loaded plan from the actions dropdown', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('catalog-plan-details-actions'))[0])
    await userEvent.click(screen.getByRole('button', { name: EDIT_PLAN_KEY }))

    expect(mockOpenCatalogPlanDrawer).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'plan-1', code: 'premium' }),
    )
  })

  it('opens the delete dialog whose callback navigates back to the plans list', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('catalog-plan-details-actions'))[0])
    await userEvent.click(screen.getByRole('button', { name: DELETE_PLAN_KEY }))

    expect(mockOpenDeleteCatalogPlanDialog).toHaveBeenCalledWith(
      expect.objectContaining({ catalogPlan: expect.objectContaining({ id: 'plan-1' }) }),
    )

    const { callback } = mockOpenDeleteCatalogPlanDialog.mock.calls[0][0]

    callback()

    expect(testMockNavigateFn).toHaveBeenCalledWith('/plan-pricing')
  })

  // `buildActionItems` (Task 6) always offers copy regardless of permissions, so the
  // dropdown itself stays visible; only edit and delete drop out.
  it('offers only the copy action without update or delete permissions', async () => {
    mockHasPermissions.mockReturnValue(false)

    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('catalog-plan-details-actions'))[0])

    expect(screen.queryByRole('button', { name: EDIT_PLAN_KEY })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: DELETE_PLAN_KEY })).not.toBeInTheDocument()
  })

  describe('GIVEN copy to production', () => {
    afterEach(() => {
      mockCanCopyToProduction = false
    })

    it('WHEN the member can copy items THEN the action copies the plan to production', async () => {
      mockCanCopyToProduction = true

      await act(() => renderPage())

      await userEvent.click((await screen.findAllByTestId('catalog-plan-details-actions'))[0])
      await userEvent.click(screen.getByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID))

      expect(mockCopyToProduction).toHaveBeenCalledWith({
        itemType: CopyToProductionItemTypeEnum.CatalogPlan,
        id: 'plan-1',
        code: 'premium',
      })
    })

    it('WHEN the member cannot copy items THEN the action is not offered', async () => {
      await act(() => renderPage())

      await userEvent.click((await screen.findAllByTestId('catalog-plan-details-actions'))[0])

      expect(screen.queryByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
