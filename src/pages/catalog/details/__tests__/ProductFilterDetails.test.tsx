import { ApolloClient, useApolloClient } from '@apollo/client'
import { act, render as rtlRender, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useMainHeaderReader } from '~/components/MainHeader/MainHeaderContext'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { GetProductFilterForDetailsDocument } from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn, TestMocksType } from '~/test-utils'

import ProductFilterDetails, {
  PRODUCT_ITEM_FILTER_DETAILS_ACTIONS_TEST_ID,
  PRODUCT_ITEM_FILTER_DETAILS_CREATE_RATE_CARD_TEST_ID,
  PRODUCT_ITEM_FILTER_DETAILS_DELETE_TEST_ID,
  PRODUCT_ITEM_FILTER_DETAILS_EDIT_TEST_ID,
} from '../ProductFilterDetails'

const mockOpenEditProductFilterDrawer = jest.fn()
const mockOpenRateCardDrawer = jest.fn()
const mockOpenDeleteProductFilterDialog = jest.fn()
const mockHasPermissions = jest.fn()
let mockIsPremium = true

jest.mock('~/pages/catalog/drawers/productFilter/useProductFilterDrawer', () => ({
  useProductFilterDrawer: () => ({ openDrawer: mockOpenEditProductFilterDrawer }),
}))

jest.mock('~/pages/catalog/drawers/rateCard/useRateCardDrawer', () => ({
  RATE_CARD_DRAWER_TITLE_CREATE_KEY: 'text_1784925227817k72h5sd0wyu',
  useRateCardDrawer: () => ({ openDrawer: mockOpenRateCardDrawer }),
}))

jest.mock('~/pages/catalog/dialogs/useDeleteProductFilterDialog', () => ({
  useDeleteProductFilterDialog: () => ({
    openDeleteProductFilterDialog: mockOpenDeleteProductFilterDialog,
  }),
}))

jest.mock('../ProductFilterDetailsOverview', () => ({
  __esModule: true,
  default: () => null,
}))

jest.mock('../ProductFilterActivityLogs', () => ({
  __esModule: true,
  default: () => null,
}))

const mockRateCardPreviewProps = jest.fn()

// RateCardPreview imports useRateCardDrawer, which reaches drawerStack's
// import.meta and crashes Jest; stub it out (capture the props so the scope
// wiring can still be asserted, mirroring the drift test pattern).
jest.mock('../RateCardPreview', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockRateCardPreviewProps(props)
    return null
  },
}))

const mockCatalogPlansTabListProps = jest.fn()

// Same rationale as the RateCardPreview mock above: CatalogPlansTabList pulls in
// useCatalogPlanTableActions -> useCatalogPlanDrawer -> BaseDrawer, which crashes
// Jest on drawerStack's relative import (the moduleNameMapper alias only matches
// the `~/...` form, not BaseDrawer's `./drawerStack`).
jest.mock('../CatalogPlansTabList', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockCatalogPlansTabListProps(props)
    return null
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

const productFilterFixture = {
  __typename: 'ProductFilter',
  id: 'pif-1',
  name: 'Region filter',
  code: 'region_filter',
  description: 'Filters by region',
  invoiceDisplayName: 'Region',
  attachedToPlanOrSubscription: false,
  product: {
    __typename: 'Product',
    id: 'pitem-1',
    name: 'Seats',
    code: 'seats',
  },
  values: [],
}

const detailsQueryMock = {
  request: { query: GetProductFilterForDetailsDocument, variables: { id: 'pif-1' } },
  result: { data: { productFilter: productFilterFixture } },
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

const ProductFilterDetailsWithHeader = () => (
  <>
    <MainHeader />
    <MainHeaderConfigSpy />
    <ApolloClientSpy />
    <ProductFilterDetails />
  </>
)

// forceTypenames + __typename in the fixture: the query spreads fragments, and
// the cache only writes fragment fields when it can match the typename.
const renderPage = (mocks: TestMocksType = [detailsQueryMock]) =>
  rtlRender(<ProductFilterDetailsWithHeader />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={mocks}
        useParams={{ productFilterId: 'pif-1', tab: 'overview' }}
      >
        {children}
      </AllTheProviders>
    ),
  })

describe('ProductFilterDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    capturedApolloClient = undefined
    mockHasPermissions.mockReturnValue(true)
    mockIsPremium = true
    window.history.pushState({}, '', '/')
  })

  it('displays the product filter name and code in the header once loaded', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent('Region')
    })
    expect(screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)[0]).toHaveTextContent(
      'region_filter',
    )
  })

  it('renders the catalog breadcrumb link and the static grey product filter crumb', async () => {
    await act(() => renderPage())

    const catalogCrumb = await screen.findByRole('link', {
      name: 'text_1783019143196z1oi70j03vt',
    })

    expect(catalogCrumb).toHaveAttribute('href', '/product-catalog/product-filters')
  })

  it('shows the overview, rate cards, plans and activity logs tabs', async () => {
    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.getByText('text_1783104239825nxqno33u945')).toBeInTheDocument()
    expect(screen.getByText('text_62442e40cea25600b0b6d85a')).toBeInTheDocument()
    expect(screen.getByText('text_1747314141347qq6rasuxisl')).toBeInTheDocument()
  })

  it('shows the activity logs tab when premium and permitted', async () => {
    mockIsPremium = true
    mockHasPermissions.mockReturnValue(true)

    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.getByText('text_1747314141347qq6rasuxisl')).toBeInTheDocument()
  })

  it('hides the activity logs tab without premium', async () => {
    mockIsPremium = false

    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.queryByText('text_1747314141347qq6rasuxisl')).not.toBeInTheDocument()
  })

  it('hides the activity logs tab without the auditLogsView permission', async () => {
    mockHasPermissions.mockImplementation(
      (permissions: string[]) => !permissions.includes('auditLogsView'),
    )

    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.queryByText('text_1747314141347qq6rasuxisl')).not.toBeInTheDocument()
  })

  it('hides the plans tab without the plansView permission', async () => {
    mockHasPermissions.mockImplementation(
      (permissions: string[]) => !permissions.includes('plansView'),
    )

    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.queryByText('text_62442e40cea25600b0b6d85a')).not.toBeInTheDocument()
  })

  it('renders the RateCardPreview scoped to this product filter when that tab is active', async () => {
    window.history.pushState({}, '', '/product-catalog/product-filters/pif-1/rate-cards')

    await act(() => renderPage())

    await waitFor(() => {
      expect(mockRateCardPreviewProps).toHaveBeenCalledWith({
        scope: {
          productFilter: expect.objectContaining({
            id: 'pif-1',
            name: 'Region filter',
            product: expect.objectContaining({ id: 'pitem-1', name: 'Seats' }),
          }),
        },
      })
    })
  })

  it('renders CatalogPlansTabList scoped to this product filter when that tab is active', async () => {
    window.history.pushState({}, '', '/product-catalog/product-filters/pif-1/plans')

    await act(() => renderPage())

    await waitFor(() => {
      expect(mockCatalogPlansTabListProps).toHaveBeenCalledWith({
        scope: { productFilterId: 'pif-1' },
      })
    })
  })

  it('opens the edit drawer with the loaded item filter from the actions dropdown', async () => {
    await act(() => renderPage())

    await userEvent.click(
      (await screen.findAllByTestId(PRODUCT_ITEM_FILTER_DETAILS_ACTIONS_TEST_ID))[0],
    )
    await userEvent.click(screen.getByTestId(PRODUCT_ITEM_FILTER_DETAILS_EDIT_TEST_ID))

    expect(mockOpenEditProductFilterDrawer).toHaveBeenCalledWith(
      expect.objectContaining({
        productFilter: expect.objectContaining({ id: 'pif-1', code: 'region_filter' }),
      }),
    )
  })

  it('opens the create rate card drawer scoped to the filter between edit and delete', async () => {
    await act(() => renderPage())

    await userEvent.click(
      (await screen.findAllByTestId(PRODUCT_ITEM_FILTER_DETAILS_ACTIONS_TEST_ID))[0],
    )

    const editAction = screen.getByTestId(PRODUCT_ITEM_FILTER_DETAILS_EDIT_TEST_ID)
    const createAction = screen.getByTestId(PRODUCT_ITEM_FILTER_DETAILS_CREATE_RATE_CARD_TEST_ID)
    const deleteAction = screen.getByTestId(PRODUCT_ITEM_FILTER_DETAILS_DELETE_TEST_ID)

    expect(createAction).toHaveTextContent('text_1784925227817k72h5sd0wyu')
    expect(editAction.compareDocumentPosition(createAction)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(createAction.compareDocumentPosition(deleteAction)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )

    await userEvent.click(createAction)

    expect(mockOpenRateCardDrawer).toHaveBeenCalledWith({
      attachToProductFilter: expect.objectContaining({
        id: 'pif-1',
        name: 'Region filter',
        product: expect.objectContaining({ id: 'pitem-1', name: 'Seats' }),
      }),
    })
  })

  it('opens the create rate card drawer with a filter renamed without remounting the header', async () => {
    const renamedProductFilterMock = {
      ...detailsQueryMock,
      result: {
        data: {
          productFilter: {
            ...productFilterFixture,
            name: 'Renamed region filter',
          },
        },
      },
    }

    await act(() => renderPage([detailsQueryMock, renamedProductFilterMock]))

    await waitFor(() => {
      expect(mainHeaderConfigSpy).toHaveBeenCalledWith(
        expect.objectContaining({ snapshotKey: expect.stringContaining('Region filter') }),
      )
    })

    await act(async () => {
      await getCapturedApolloClient().refetchQueries({
        include: [GetProductFilterForDetailsDocument],
      })
    })

    await waitFor(() => {
      expect(mainHeaderConfigSpy).toHaveBeenCalledWith(
        expect.objectContaining({ snapshotKey: expect.stringContaining('Renamed region filter') }),
      )
    })

    await userEvent.click(
      (await screen.findAllByTestId(PRODUCT_ITEM_FILTER_DETAILS_ACTIONS_TEST_ID))[0],
    )
    await userEvent.click(screen.getByTestId(PRODUCT_ITEM_FILTER_DETAILS_CREATE_RATE_CARD_TEST_ID))

    expect(mockOpenRateCardDrawer).toHaveBeenCalledWith({
      attachToProductFilter: expect.objectContaining({ name: 'Renamed region filter' }),
    })
  })

  it('opens the delete dialog whose callback navigates back to the product filters list', async () => {
    await act(() => renderPage())

    await userEvent.click(
      (await screen.findAllByTestId(PRODUCT_ITEM_FILTER_DETAILS_ACTIONS_TEST_ID))[0],
    )
    await userEvent.click(screen.getByTestId(PRODUCT_ITEM_FILTER_DETAILS_DELETE_TEST_ID))

    expect(mockOpenDeleteProductFilterDialog).toHaveBeenCalledWith(
      expect.objectContaining({
        productFilter: expect.objectContaining({ id: 'pif-1' }),
      }),
    )

    const { callback } = mockOpenDeleteProductFilterDialog.mock.calls[0][0]

    callback()

    expect(testMockNavigateFn).toHaveBeenCalledWith('/product-catalog/product-filters')
  })

  it('hides the whole actions dropdown without the update and delete permissions', async () => {
    mockHasPermissions.mockReturnValue(false)

    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent('Region')
    })
    expect(
      screen.queryByTestId(PRODUCT_ITEM_FILTER_DETAILS_ACTIONS_TEST_ID),
    ).not.toBeInTheDocument()
  })

  it('redirects to the product filters list when the item filter is not found', async () => {
    const notFoundMock = {
      request: { query: GetProductFilterForDetailsDocument, variables: { id: 'pif-1' } },
      result: {
        errors: [
          {
            message: 'Resource not found',
            extensions: { code: 'not_found' },
          },
        ],
      },
    }

    await act(() =>
      rtlRender(<ProductFilterDetailsWithHeader />, {
        wrapper: ({ children }) => (
          <AllTheProviders
            forceTypenames
            mocks={[notFoundMock]}
            useParams={{ productFilterId: 'pif-1', tab: 'overview' }}
          >
            {children}
          </AllTheProviders>
        ),
      }),
    )

    await waitFor(() => {
      expect(testMockNavigateFn).toHaveBeenCalledWith('/product-catalog/product-filters', {
        replace: true,
      })
    })
  })
})
