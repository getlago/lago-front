import { act, render as rtlRender, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { COPY_TO_PRODUCTION_ACTION_TEST_ID } from '~/components/sandbox/useCopyToProduction'
import { ProductDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  CopyToProductionItemTypeEnum,
  GetProductForDetailsDocument,
  ProductTypeEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import ProductDetails, {
  PRODUCT_DETAILS_CREATE_FILTER_TEST_ID,
  PRODUCT_DETAILS_CREATE_RATE_CARD_TEST_ID,
} from '../ProductDetails'

const mockOpenEditProductDrawer = jest.fn()
const mockOpenProductFilterDrawer = jest.fn()
const mockOpenRateCardDrawer = jest.fn()
const mockOpenDeleteProductDialog = jest.fn()
const mockHasPermissions = jest.fn()
let mockIsPremium = true

// The real preview pulls in the drawer/delete hooks via the shared columns and
// actions, which reach import.meta and crash Jest; stub it out.
jest.mock('../ProductFilterPreview', () => ({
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
// Jest on drawerStack's relative import.
jest.mock('../CatalogPlansTabList', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockCatalogPlansTabListProps(props)
    return null
  },
}))

const mockProductActivityLogsProps = jest.fn()

jest.mock('../ProductActivityLogs', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockProductActivityLogsProps(props)
    return null
  },
}))

jest.mock('~/pages/catalog/drawers/product/useProductDrawer', () => ({
  useProductDrawer: () => ({ openDrawer: mockOpenEditProductDrawer }),
}))

jest.mock('~/pages/catalog/drawers/productFilter/useProductFilterDrawer', () => ({
  useProductFilterDrawer: () => ({ openDrawer: mockOpenProductFilterDrawer }),
}))

jest.mock('~/pages/catalog/drawers/rateCard/useRateCardDrawer', () => ({
  RATE_CARD_DRAWER_TITLE_CREATE_KEY: 'text_1784925227817k72h5sd0wyu',
  useRateCardDrawer: () => ({ openDrawer: mockOpenRateCardDrawer }),
}))

jest.mock('~/pages/catalog/dialogs/useDeleteProductDialog', () => ({
  useDeleteProductDialog: () => ({
    openDeleteProductDialog: mockOpenDeleteProductDialog,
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

const productFixture = {
  __typename: 'Product',
  id: 'pitem-1',
  name: 'Seats',
  code: 'seats',
  description: 'Per seat billing',
  invoiceDisplayName: 'Seat charge',
  productType: ProductTypeEnum.Fixed,
  attachedToPlanOrSubscription: false,
  productCategory: null,
  billableMetric: null,
}

const detailsQueryMock = {
  request: { query: GetProductForDetailsDocument, variables: { id: 'pitem-1' } },
  result: { data: { product: productFixture } },
}

const ProductDetailsWithHeader = () => (
  <>
    <MainHeader />
    <ProductDetails />
  </>
)

// forceTypenames + __typename in the fixture: the query spreads fragments, and
// the cache only writes fragment fields when it can match the typename.
const renderPage = (
  tab: ProductDetailsTabsOptionsEnum = ProductDetailsTabsOptionsEnum.overview,
  product: Record<string, unknown> = productFixture,
) => {
  window.history.pushState({}, '', `/product-catalog/products/pitem-1/${tab}`)

  return rtlRender(<ProductDetailsWithHeader />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={[
          {
            ...detailsQueryMock,
            result: { data: { product } },
          },
        ]}
        useParams={{ productId: 'pitem-1', tab }}
      >
        {children}
      </AllTheProviders>
    ),
  })
}

const mockCopyToProduction = jest.fn()
let mockCanCopyToProduction = false

jest.mock('~/components/sandbox/useCopyToProduction', () => ({
  ...jest.requireActual('~/components/sandbox/useCopyToProduction'),
  useCopyToProduction: () => ({
    canCopyToProduction: mockCanCopyToProduction,
    copyToProduction: mockCopyToProduction,
  }),
}))

describe('ProductDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
    mockIsPremium = true
  })

  it('displays the product name and code in the header once loaded', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent('Seats')
    })
    expect(screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)[0]).toHaveTextContent('seats')
  })

  it('renders the catalog breadcrumb link and the static grey product crumb', async () => {
    await act(() => renderPage())

    const catalogCrumb = await screen.findByRole('link', {
      name: 'text_1783019143196z1oi70j03vt',
    })

    expect(catalogCrumb).toHaveAttribute('href', '/product-catalog/products')
    expect(screen.getByText('text_1783980718114nwd34e3ji77')).toBeInTheDocument()
  })

  it('shows overview, rate cards, item filters and plans tabs, plus activity logs for premium', async () => {
    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.getByText('text_1783104239825nxqno33u945')).toBeInTheDocument()
    expect(screen.getByText('text_1783980718114wkor6aysepe')).toBeInTheDocument()
    expect(screen.getByText('text_62442e40cea25600b0b6d85a')).toBeInTheDocument()
    expect(screen.getByText('text_1747314141347qq6rasuxisl')).toBeInTheDocument()
  })

  it('renders the RateCardPreview scoped to this product on the rate cards tab', async () => {
    await act(() => renderPage(ProductDetailsTabsOptionsEnum.rateCards))

    await waitFor(() => {
      expect(mockRateCardPreviewProps).toHaveBeenCalledWith({
        scope: { product: expect.objectContaining({ id: 'pitem-1', name: 'Seats' }) },
      })
    })
  })

  it('renders CatalogPlansTabList scoped to this product on the plans tab', async () => {
    await act(() => renderPage(ProductDetailsTabsOptionsEnum.plans))

    await waitFor(() => {
      expect(mockCatalogPlansTabListProps).toHaveBeenCalledWith({
        scope: { productId: 'pitem-1' },
      })
    })
  })

  it('renders the activity logs tab content scoped to the product', async () => {
    await act(() => renderPage(ProductDetailsTabsOptionsEnum.activityLogs))

    await waitFor(() => {
      expect(mockProductActivityLogsProps).toHaveBeenCalledWith({ productId: 'pitem-1' })
    })
  })

  it('hides the activity logs tab without premium', async () => {
    mockIsPremium = false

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

  it('opens the edit drawer with the loaded item from the actions dropdown', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('product-item-details-actions'))[0])
    await userEvent.click(screen.getByTestId('product-item-details-edit'))

    expect(mockOpenEditProductDrawer).toHaveBeenCalledWith(
      expect.objectContaining({
        product: expect.objectContaining({ id: 'pitem-1', code: 'seats' }),
      }),
    )
  })

  it('shows create rate card for a fixed product but hides create filter', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('product-item-details-actions'))[0])

    expect(screen.queryByTestId(PRODUCT_DETAILS_CREATE_FILTER_TEST_ID)).not.toBeInTheDocument()
    expect(screen.getByTestId(PRODUCT_DETAILS_CREATE_RATE_CARD_TEST_ID)).toHaveTextContent(
      'text_1784925227817k72h5sd0wyu',
    )
  })

  it('shows create rate card for a metered product without filters but hides create filter', async () => {
    const meteredProduct = {
      ...productFixture,
      productType: ProductTypeEnum.Metered,
      billableMetric: {
        __typename: 'BillableMetric',
        id: 'metric-1',
        name: 'Seat usage',
        code: 'seat_usage',
        aggregationType: 'sum_agg',
        recurring: true,
        filters: [],
      },
    }

    await act(() => renderPage(ProductDetailsTabsOptionsEnum.overview, meteredProduct))

    await userEvent.click((await screen.findAllByTestId('product-item-details-actions'))[0])

    expect(screen.queryByTestId(PRODUCT_DETAILS_CREATE_FILTER_TEST_ID)).not.toBeInTheDocument()
    expect(screen.getByTestId(PRODUCT_DETAILS_CREATE_RATE_CARD_TEST_ID)).toBeInTheDocument()
  })

  it('opens both creation drawers for a metered product and keeps delete last', async () => {
    const meteredProduct = {
      ...productFixture,
      productType: ProductTypeEnum.Metered,
      billableMetric: {
        __typename: 'BillableMetric',
        id: 'metric-1',
        name: 'Seat usage',
        code: 'seat_usage',
        aggregationType: 'sum_agg',
        recurring: true,
        filters: [
          { __typename: 'BillableMetricFilter', id: 'filter-1', key: 'region', values: [] },
        ],
      },
    }

    await act(() => renderPage(ProductDetailsTabsOptionsEnum.overview, meteredProduct))

    await userEvent.click((await screen.findAllByTestId('product-item-details-actions'))[0])

    const editAction = screen.getByTestId('product-item-details-edit')
    const createFilterAction = screen.getByTestId(PRODUCT_DETAILS_CREATE_FILTER_TEST_ID)
    const createRateCardAction = screen.getByTestId(PRODUCT_DETAILS_CREATE_RATE_CARD_TEST_ID)
    const deleteAction = screen.getByTestId('product-item-details-delete')

    expect(createFilterAction).toHaveTextContent('text_17836220307039rf790f045t')
    expect(editAction.compareDocumentPosition(createFilterAction)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(createRateCardAction.compareDocumentPosition(deleteAction)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )

    await userEvent.click(createFilterAction)

    expect(mockOpenProductFilterDrawer).toHaveBeenCalledWith({
      attachToProduct: {
        id: 'pitem-1',
        name: 'Seats',
        code: 'seats',
        billableMetricFilters: [
          expect.objectContaining({ id: 'filter-1', key: 'region', values: [] }),
        ],
      },
    })

    await userEvent.click((await screen.findAllByTestId('product-item-details-actions'))[0])
    await userEvent.click(screen.getByTestId(PRODUCT_DETAILS_CREATE_RATE_CARD_TEST_ID))

    expect(mockOpenRateCardDrawer).toHaveBeenCalledWith({
      attachToProduct: expect.objectContaining({
        id: 'pitem-1',
        productType: ProductTypeEnum.Metered,
      }),
    })
  })

  it('opens the delete dialog whose callback navigates back to the products list', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('product-item-details-actions'))[0])
    await userEvent.click(screen.getByTestId('product-item-details-delete'))

    expect(mockOpenDeleteProductDialog).toHaveBeenCalledWith(
      expect.objectContaining({
        product: expect.objectContaining({ id: 'pitem-1' }),
      }),
    )

    const { callback } = mockOpenDeleteProductDialog.mock.calls[0][0]

    callback()

    expect(testMockNavigateFn).toHaveBeenCalledWith('/product-catalog/products')
  })

  it('hides the whole actions dropdown without the update and delete permissions', async () => {
    mockHasPermissions.mockReturnValue(false)

    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent('Seats')
    })
    expect(screen.queryByTestId('product-item-details-actions')).not.toBeInTheDocument()
  })

  describe('GIVEN copy to production', () => {
    afterEach(() => {
      mockCanCopyToProduction = false
    })

    it('WHEN the member can copy items THEN the action copies the item to production', async () => {
      mockCanCopyToProduction = true

      await act(() => renderPage())

      await userEvent.click((await screen.findAllByTestId('product-item-details-actions'))[0])
      await userEvent.click(screen.getByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID))

      expect(mockCopyToProduction).toHaveBeenCalledWith({
        itemType: CopyToProductionItemTypeEnum.Product,
        id: 'pitem-1',
        code: 'seats',
      })
    })

    it('WHEN the member cannot copy items THEN the action is not offered', async () => {
      await act(() => renderPage())

      await userEvent.click((await screen.findAllByTestId('product-item-details-actions'))[0])

      expect(screen.queryByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
