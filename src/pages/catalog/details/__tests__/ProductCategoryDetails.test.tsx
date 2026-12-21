import { act, render as rtlRender, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { COPY_TO_PRODUCTION_ACTION_TEST_ID } from '~/components/sandbox/useCopyToProduction'
import { ProductCategoryDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  CopyToProductionItemTypeEnum,
  GetProductCategoryForDetailsDocument,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import ProductCategoryDetails, {
  PRODUCT_CATEGORY_DETAILS_CREATE_PRODUCT_TEST_ID,
} from '../ProductCategoryDetails'

const mockOpenEditProductCategoryDrawer = jest.fn()
const mockOpenProductDrawer = jest.fn()
const mockOpenDeleteProductCategoryDialog = jest.fn()
const mockHasPermissions = jest.fn()
let mockIsPremium = true

jest.mock('~/pages/catalog/drawers/productCategory/useProductCategoryDrawer', () => ({
  useProductCategoryDrawer: () => ({ openDrawer: mockOpenEditProductCategoryDrawer }),
}))

jest.mock('~/pages/catalog/drawers/product/useProductDrawer', () => ({
  useProductDrawer: () => ({ openDrawer: mockOpenProductDrawer }),
}))

jest.mock('~/pages/catalog/dialogs/useDeleteProductCategoryDialog', () => ({
  useDeleteProductCategoryDialog: () => ({
    openDeleteProductCategoryDialog: mockOpenDeleteProductCategoryDialog,
  }),
}))

// The product-items tab preview pulls the product-item drawer chain (drawerStack
// uses import.meta and crashes Jest); this suite only exercises the header/tabs.
jest.mock('../ProductCategoryDetailsProducts', () => ({
  ProductCategoryDetailsProducts: () => null,
}))

const mockCatalogPlansTabListProps = jest.fn()

// Same rationale as the ProductCategoryDetailsProducts mock above: CatalogPlansTabList
// pulls in the catalog-plan drawer chain (drawerStack uses import.meta and crashes Jest).
jest.mock('../CatalogPlansTabList', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockCatalogPlansTabListProps(props)
    return null
  },
}))

const mockProductCategoryActivityLogsProps = jest.fn()

jest.mock('../ProductCategoryActivityLogs', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockProductCategoryActivityLogsProps(props)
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

const productCategoryFixture = {
  __typename: 'ProductCategory',
  id: 'prod-1',
  name: 'Object storage',
  code: 'object_storage',
  description: 'Base storage productCategory',
  invoiceDisplayName: 'Storage',
  attachedToPlanOrSubscription: false,
}

const detailsQueryMock = {
  request: { query: GetProductCategoryForDetailsDocument, variables: { id: 'prod-1' } },
  result: { data: { productCategory: productCategoryFixture } },
}

const ProductCategoryDetailsWithHeader = () => (
  <>
    <MainHeader />
    <ProductCategoryDetails />
  </>
)

// forceTypenames + __typename in the fixture: the query spreads fragments, and
// the cache only writes fragment fields when it can match the typename.
const renderPage = (
  tab: ProductCategoryDetailsTabsOptionsEnum = ProductCategoryDetailsTabsOptionsEnum.overview,
) => {
  window.history.pushState({}, '', `/product-catalog/product-categories/prod-1/${tab}`)

  return rtlRender(<ProductCategoryDetailsWithHeader />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={[detailsQueryMock]}
        useParams={{ productCategoryId: 'prod-1', tab }}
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

describe('ProductCategoryDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
    mockIsPremium = true
  })

  it('displays the productCategory name and code in the header once loaded', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
        'Object storage',
      )
    })
    expect(screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)[0]).toHaveTextContent(
      'object_storage',
    )
  })

  it('renders the catalog breadcrumb link and the static grey productCategory crumb', async () => {
    await act(() => renderPage())

    const catalogCrumb = await screen.findByRole('link', {
      name: 'text_1783019143196z1oi70j03vt',
    })

    expect(catalogCrumb).toHaveAttribute('href', '/product-catalog/product-categories')
    expect(
      screen.queryByRole('link', { name: 'text_1786374750349h8y80oq55h9' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('text_1786374750349h8y80oq55h9')).toBeInTheDocument()
  })

  it('shows the overview, products and plans tabs, plus activity logs for premium', async () => {
    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.getByText('text_17831042398250iwa2xp8pba')).toBeInTheDocument()
    expect(screen.getByText('text_62442e40cea25600b0b6d85a')).toBeInTheDocument()
    expect(screen.getByText('text_1747314141347qq6rasuxisl')).toBeInTheDocument()
  })

  it('renders CatalogPlansTabList scoped to this product category on the plans tab', async () => {
    await act(() => renderPage(ProductCategoryDetailsTabsOptionsEnum.plans))

    await waitFor(() => {
      expect(mockCatalogPlansTabListProps).toHaveBeenCalledWith({
        scope: { productCategoryId: 'prod-1' },
      })
    })
  })

  it('renders the activity logs tab content scoped to the product category', async () => {
    await act(() => renderPage(ProductCategoryDetailsTabsOptionsEnum.activityLogs))

    await waitFor(() => {
      expect(mockProductCategoryActivityLogsProps).toHaveBeenCalledWith({
        productCategoryId: 'prod-1',
      })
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

  it('opens the edit drawer with the loaded productCategory from the actions dropdown', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('product-details-actions'))[0])
    await userEvent.click(screen.getByTestId('product-details-edit'))

    expect(mockOpenEditProductCategoryDrawer).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'prod-1', code: 'object_storage' }),
    )
  })

  it('opens the create product drawer scoped to the loaded category between edit and delete', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('product-details-actions'))[0])

    const editAction = screen.getByTestId('product-details-edit')
    const createAction = screen.getByTestId(PRODUCT_CATEGORY_DETAILS_CREATE_PRODUCT_TEST_ID)
    const deleteAction = screen.getByTestId('product-details-delete')

    expect(createAction).toHaveTextContent('text_1783622030703m9jlurg4jsn')
    expect(editAction.compareDocumentPosition(createAction)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(createAction.compareDocumentPosition(deleteAction)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )

    await userEvent.click(createAction)

    expect(mockOpenProductDrawer).toHaveBeenCalledWith({
      attachToProductCategory: expect.objectContaining({
        id: 'prod-1',
        name: 'Object storage',
        code: 'object_storage',
      }),
    })
  })

  it('opens the delete dialog whose callback navigates back to the productCategories list', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId('product-details-actions'))[0])
    await userEvent.click(screen.getByTestId('product-details-delete'))

    expect(mockOpenDeleteProductCategoryDialog).toHaveBeenCalledWith(
      expect.objectContaining({ productCategory: expect.objectContaining({ id: 'prod-1' }) }),
    )

    const { callback } = mockOpenDeleteProductCategoryDialog.mock.calls[0][0]

    callback()

    expect(testMockNavigateFn).toHaveBeenCalledWith('/product-catalog/product-categories')
  })

  it('hides the whole actions dropdown without the update and delete permissions', async () => {
    mockHasPermissions.mockReturnValue(false)

    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
        'Object storage',
      )
    })
    expect(screen.queryByTestId('product-details-actions')).not.toBeInTheDocument()
    expect(screen.queryByTestId('product-details-edit')).not.toBeInTheDocument()
    expect(screen.queryByTestId('product-details-delete')).not.toBeInTheDocument()
  })

  describe('GIVEN copy to production', () => {
    afterEach(() => {
      mockCanCopyToProduction = false
    })

    it('WHEN the member can copy items THEN the action copies the item to production', async () => {
      mockCanCopyToProduction = true

      await act(() => renderPage())

      await userEvent.click((await screen.findAllByTestId('product-details-actions'))[0])
      await userEvent.click(screen.getByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID))

      expect(mockCopyToProduction).toHaveBeenCalledWith({
        itemType: CopyToProductionItemTypeEnum.ProductCategory,
        id: 'prod-1',
        code: 'object_storage',
      })
    })

    it('WHEN the member cannot copy items THEN the action is not offered', async () => {
      await act(() => renderPage())

      await userEvent.click((await screen.findAllByTestId('product-details-actions'))[0])

      expect(screen.queryByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
