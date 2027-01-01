import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { DEBOUNCE_SEARCH_MS } from '~/hooks/useDebouncedSearch'
import { render } from '~/test-utils'

import StripeIntegrationItemsList from '../StripeIntegrationItemsList'

const ITEMS_FROM = 'text_6630e3210c13c500cd398e95'
const DEFAULT_CHOICE = 'text_65281f686a80b400c8e2f6d1'
const PRODUCTS_CHOICE = 'text_17831042398250iwa2xp8pba'
const ADD_ONS_CHOICE = 'text_629728388c4d2300e2d3801a'
const BILLABLE_METRICS_CHOICE = 'text_623b497ad05b960101be3438'
const SEARCH_PRODUCTS = 'text_1783980718114714izppxdwq'
const PRODUCT_COLUMN = 'text_1783980718114nwd34e3ji77'
const PREPAID_CREDITS = 'text_637ccf8133d2c9a7d11ce6e1'
const DEFAULT_MAPPING_COLUMN = 'text_6630e3210c13c500cd398e97'
const UNDEFINED_STATUS = 'text_6630e3210c13c500cd398e9a'
const ERROR_TITLE = 'text_624451f920b6a500aab3761a'
const NO_PRODUCT_TITLE = 'text_1783980718114bqx4jce32fv'
const NO_SEARCH_RESULT_TITLE = 'text_1783980718114wya9wp01m5i'
const LIST_ERROR_TITLE = 'text_629728388c4d2300e2d380d5'
const FIRST_ROW_TEST_ID = 'table-row-0'
const SECOND_ROW_TEST_ID = 'table-row-1'

const prepaidCreditMapping = {
  __typename: 'CollectionMapping',
  id: 'mapping-1',
  mappingType: MappingTypeEnum.PrepaidCredit,
  externalId: 'prod_credits',
  externalAccountCode: 'txcd_10000000',
  externalName: 'Lago credits',
  billingEntityId: null,
}

const products = [
  {
    __typename: 'Product',
    id: 'product-1',
    name: 'API calls',
    code: 'api_calls',
    integrationMappings: [
      {
        __typename: 'Mapping',
        id: 'mapping-2',
        externalId: 'prod_api',
        externalAccountCode: 'txcd_10103001',
        externalName: 'Stripe API calls',
        mappableType: MappableTypeEnum.Product,
        billingEntityId: null,
      },
    ],
  },
  {
    __typename: 'Product',
    id: 'product-2',
    name: 'Platform fee',
    code: 'platform_fee',
    integrationMappings: [],
  },
]

const mockGetDefaultItems = jest.fn()
const mockGetProductsList = jest.fn()
const mockCollectionMappingsResult = jest.fn()
const mockProductsResult = jest.fn()
const mockSelection = jest.fn()
const mockSetSelectedItemType = jest.fn()
const mockOpenDrawer = jest.fn()
const mockGrantedPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermissions: (permissions: string[]) =>
      permissions.every((permission) => mockGrantedPermissions().includes(permission)),
  }),
}))

jest.mock(
  '~/pages/settings/integrations/StripeIntegrationMapItemDrawer/useStripeIntegrationMapItemDrawer',
  () => ({ useStripeIntegrationMapItemDrawer: () => ({ openDrawer: mockOpenDrawer }) }),
)

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetStripeIntegrationCollectionMappingsLazyQuery: (...args: unknown[]) => [
    mockGetDefaultItems,
    mockCollectionMappingsResult(...args),
  ],
  useGetProductsForStripeItemsListLazyQuery: (...args: unknown[]) => [
    mockGetProductsList,
    mockProductsResult(...args),
  ],
  useGetBillingEntitiesQuery: () => ({
    data: {
      billingEntities: { collection: [{ id: 'entity-1', name: 'Hooli France', code: 'fr' }] },
    },
    loading: false,
  }),
}))

jest.mock('../useIntegrationItemsListSelection', () => ({
  ...jest.requireActual('../useIntegrationItemsListSelection'),
  useIntegrationItemsListSelection: () => mockSelection(),
}))

const buildCollectionMappings = (collection: Array<Record<string, unknown>>) => ({
  data: {
    integrationCollectionMappings: { __typename: 'CollectionMappingCollection', collection },
  },
  loading: false,
  error: undefined,
})

const buildProducts = (collection: Array<Record<string, unknown>>, searchTerm?: string) => ({
  data: {
    products: {
      __typename: 'ProductCollection',
      metadata: { currentPage: 1, totalPages: 1, totalCount: collection.length },
      collection,
    },
  },
  loading: false,
  error: undefined,
  variables: { searchTerm },
  fetchMore: jest.fn(),
})

// A Stripe connection only invoices the product catalog, so the legacy types are never offered.
const renderWith = (
  selectedItemType: string,
  { canViewProducts = true, canUpdateMappings = true } = {},
) => {
  mockGrantedPermissions.mockReturnValue(
    canUpdateMappings ? ['organizationIntegrationsUpdate'] : [],
  )
  mockSelection.mockReturnValue({
    selectedItemType,
    setSelectedItemType: mockSetSelectedItemType,
    canViewProducts,
    canViewLegacyMappingTypes: false,
  })

  return render(<StripeIntegrationItemsList integrationId="invoicing-id" />)
}

describe('StripeIntegrationItemsList', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCollectionMappingsResult.mockReturnValue(buildCollectionMappings([prepaidCreditMapping]))
    mockProductsResult.mockReturnValue(buildProducts(products))
  })

  describe('GIVEN the "Items from" selector', () => {
    it('WHEN the user can see products THEN offers the default items and the products', async () => {
      const user = userEvent.setup()

      renderWith('Default')

      expect(screen.getByText(ITEMS_FROM)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: DEFAULT_CHOICE }))

      expect(screen.getByRole('button', { name: PRODUCTS_CHOICE })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: ADD_ONS_CHOICE })).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: BILLABLE_METRICS_CHOICE }),
      ).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: PRODUCTS_CHOICE }))

      expect(mockSetSelectedItemType).toHaveBeenCalledWith(MappableTypeEnum.Product)
    })

    it('WHEN the user cannot see products THEN offers the default items only', async () => {
      const user = userEvent.setup()

      renderWith('Default', { canViewProducts: false })

      await user.click(screen.getByRole('button', { name: DEFAULT_CHOICE }))

      expect(screen.queryByRole('button', { name: PRODUCTS_CHOICE })).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the default items are selected', () => {
    it('THEN reads the mappings of the invoicing integration, and not the products', () => {
      renderWith('Default')

      expect(mockCollectionMappingsResult).toHaveBeenCalledWith(
        expect.objectContaining({ variables: { integrationId: 'invoicing-id' } }),
      )
      expect(mockGetDefaultItems).toHaveBeenCalled()
      expect(mockGetProductsList).not.toHaveBeenCalled()
    })

    it('THEN shows the product mapped to prepaid credits', () => {
      renderWith('Default')

      const row = screen.getByTestId(FIRST_ROW_TEST_ID)

      expect(row).toHaveTextContent(PREPAID_CREDITS)
      expect(row).toHaveTextContent('Lago credits (prod_credits)')
      expect(screen.queryByText(UNDEFINED_STATUS)).not.toBeInTheDocument()
      expect(screen.queryByPlaceholderText(SEARCH_PRODUCTS)).not.toBeInTheDocument()
    })

    it('WHEN the user may change the mappings THEN the row opens the drawer on its mapping', async () => {
      const user = userEvent.setup()

      renderWith('Default')
      await user.click(screen.getByTestId(FIRST_ROW_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledTimes(1)
      expect(mockOpenDrawer).toHaveBeenCalledWith({
        integrationId: 'invoicing-id',
        type: MappingTypeEnum.PrepaidCredit,
        billingEntities: [expect.objectContaining({ id: null, key: 'default' })],
        itemMappings: {
          default: {
            itemId: 'mapping-1',
            itemExternalId: 'prod_credits',
            itemExternalName: 'Lago credits',
            itemExternalCode: 'txcd_10000000',
          },
        },
      })
    })

    it('WHEN the prepaid credits are not mapped THEN the row opens the drawer with no mapping', async () => {
      const user = userEvent.setup()

      mockCollectionMappingsResult.mockReturnValue(buildCollectionMappings([]))
      renderWith('Default')
      await user.click(screen.getByTestId(FIRST_ROW_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MappingTypeEnum.PrepaidCredit,
          itemMappings: {
            default: {
              itemId: null,
              itemExternalId: null,
              itemExternalName: undefined,
              itemExternalCode: undefined,
            },
          },
        }),
      )
    })

    it('WHEN the user may not change the mappings THEN the row shows the mapping and opens nothing', async () => {
      const user = userEvent.setup()

      renderWith('Default', { canUpdateMappings: false })

      const row = screen.getByTestId(FIRST_ROW_TEST_ID)

      await user.click(row)

      expect(row).toHaveTextContent('Lago credits (prod_credits)')
      expect(row).not.toHaveAttribute('tabindex')
      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })

    it('THEN shows the default mapping only, without a column per billing entity', () => {
      renderWith('Default')

      expect(screen.getByText(DEFAULT_MAPPING_COLUMN)).toBeInTheDocument()
      expect(screen.queryByText('Hooli France')).not.toBeInTheDocument()
    })

    it.each([
      ['no mapping at all', []],
      [
        'only a mapping of another billing entity',
        [{ ...prepaidCreditMapping, billingEntityId: 'entity-1' }],
      ],
      [
        'only a mapping of another type',
        [{ ...prepaidCreditMapping, mappingType: MappingTypeEnum.Coupon }],
      ],
    ])('WHEN the integration has %s THEN shows prepaid credits as undefined', (_, collection) => {
      mockCollectionMappingsResult.mockReturnValue(buildCollectionMappings(collection))

      renderWith('Default')

      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent(PREPAID_CREDITS)
      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent(UNDEFINED_STATUS)
      expect(screen.queryByText(/Lago credits/)).not.toBeInTheDocument()
    })

    it('WHEN the mappings are loading THEN shows neither a product nor the undefined status', () => {
      mockCollectionMappingsResult.mockReturnValue({ data: undefined, loading: true })

      renderWith('Default')

      expect(screen.queryByText(UNDEFINED_STATUS)).not.toBeInTheDocument()
      expect(screen.queryByText(ERROR_TITLE)).not.toBeInTheDocument()
    })

    it('WHEN the mappings are read again with the cached ones on screen THEN keeps the product', () => {
      mockCollectionMappingsResult.mockReturnValue({
        ...buildCollectionMappings([prepaidCreditMapping]),
        loading: true,
      })

      renderWith('Default')

      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent('Lago credits (prod_credits)')
    })

    it('WHEN the mappings could not be read THEN shows the error and no row', () => {
      mockCollectionMappingsResult.mockReturnValue({
        data: undefined,
        loading: false,
        error: new Error('Network error'),
      })

      renderWith('Default')

      expect(screen.getByText(ERROR_TITLE)).toBeInTheDocument()
      expect(screen.queryByText(PREPAID_CREDITS)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the products are selected', () => {
    it('THEN reads the products with their mappings for the invoicing integration only', () => {
      renderWith(MappableTypeEnum.Product)

      expect(mockProductsResult).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: expect.objectContaining({ integrationId: 'invoicing-id' }),
        }),
      )
      expect(mockGetProductsList).toHaveBeenCalled()
      expect(mockGetDefaultItems).not.toHaveBeenCalled()
    })

    it('THEN lists each product with its Stripe product, or as undefined', () => {
      renderWith(MappableTypeEnum.Product)

      const mappedRow = screen.getByTestId(FIRST_ROW_TEST_ID)
      const unmappedRow = screen.getByTestId(SECOND_ROW_TEST_ID)

      expect(screen.getByText(PRODUCT_COLUMN)).toBeInTheDocument()
      expect(mappedRow).toHaveTextContent('API calls')
      expect(mappedRow).toHaveTextContent('api_calls')
      expect(mappedRow).toHaveTextContent('Stripe API calls (prod_api)')
      expect(unmappedRow).toHaveTextContent('Platform fee')
      expect(unmappedRow).toHaveTextContent(UNDEFINED_STATUS)
      expect(screen.queryByText(PREPAID_CREDITS)).not.toBeInTheDocument()
    })

    it('THEN shows one mapping per product, without a column per billing entity', () => {
      renderWith(MappableTypeEnum.Product)

      expect(screen.getByText(DEFAULT_MAPPING_COLUMN)).toBeInTheDocument()
      expect(screen.queryByText('Hooli France')).not.toBeInTheDocument()
    })

    it('WHEN the user may change the mappings THEN a mapped row opens the drawer on its mapping', async () => {
      const user = userEvent.setup()

      renderWith(MappableTypeEnum.Product)
      await user.click(screen.getByTestId(FIRST_ROW_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledTimes(1)
      expect(mockOpenDrawer).toHaveBeenCalledWith({
        integrationId: 'invoicing-id',
        type: MappableTypeEnum.Product,
        billingEntities: [expect.objectContaining({ id: null, key: 'default' })],
        itemMappings: {
          default: {
            itemId: 'mapping-2',
            itemExternalId: 'prod_api',
            itemExternalName: 'Stripe API calls',
            itemExternalCode: 'txcd_10103001',
            lagoMappableId: 'product-1',
            lagoMappableName: 'API calls',
          },
        },
      })
    })

    it('WHEN the product is not mapped THEN its row opens the drawer with the product alone', async () => {
      const user = userEvent.setup()

      renderWith(MappableTypeEnum.Product)
      await user.click(screen.getByTestId(SECOND_ROW_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MappableTypeEnum.Product,
          itemMappings: {
            default: {
              itemId: null,
              itemExternalId: null,
              itemExternalName: undefined,
              itemExternalCode: undefined,
              lagoMappableId: 'product-2',
              lagoMappableName: 'Platform fee',
            },
          },
        }),
      )
    })

    it('WHEN the user may not change the mappings THEN the rows show the mappings and open nothing', async () => {
      const user = userEvent.setup()

      renderWith(MappableTypeEnum.Product, { canUpdateMappings: false })

      const row = screen.getByTestId(FIRST_ROW_TEST_ID)

      await user.click(row)

      expect(row).toHaveTextContent('Stripe API calls (prod_api)')
      expect(row).not.toHaveAttribute('tabindex')
      expect(screen.getByTestId(SECOND_ROW_TEST_ID)).not.toHaveAttribute('tabindex')
      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })

    it('WHEN a product is only mapped for a billing entity THEN shows it as undefined', () => {
      mockProductsResult.mockReturnValue(
        buildProducts([
          {
            ...products[0],
            integrationMappings: [
              { ...products[0].integrationMappings[0], billingEntityId: 'entity-1' },
            ],
          },
        ]),
      )

      renderWith(MappableTypeEnum.Product)

      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent(UNDEFINED_STATUS)
    })

    it('WHEN the user types a search THEN reads the products matching it', () => {
      jest.useFakeTimers()

      renderWith(MappableTypeEnum.Product)
      mockGetProductsList.mockClear()

      fireEvent.change(screen.getByPlaceholderText(SEARCH_PRODUCTS), { target: { value: 'calls' } })
      act(() => {
        jest.advanceTimersByTime(DEBOUNCE_SEARCH_MS)
      })

      expect(mockGetProductsList).toHaveBeenCalledWith({ variables: { searchTerm: 'calls' } })

      jest.useRealTimers()
    })

    it('WHEN the organization has no product THEN invites to create one', () => {
      mockProductsResult.mockReturnValue(buildProducts([]))

      renderWith(MappableTypeEnum.Product)

      expect(screen.getByText(NO_PRODUCT_TITLE)).toBeInTheDocument()
      expect(screen.queryByTestId(FIRST_ROW_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN a search matches no product THEN says so', () => {
      mockProductsResult.mockReturnValue(buildProducts([], 'nothing'))

      renderWith(MappableTypeEnum.Product)

      expect(screen.getByText(NO_SEARCH_RESULT_TITLE)).toBeInTheDocument()
      expect(screen.queryByText(NO_PRODUCT_TITLE)).not.toBeInTheDocument()
    })

    it('WHEN the products could not be read THEN shows the error and no row', () => {
      mockProductsResult.mockReturnValue({
        ...buildProducts([]),
        data: undefined,
        error: new Error('Network error'),
      })

      renderWith(MappableTypeEnum.Product)

      expect(screen.getByText(LIST_ERROR_TITLE)).toBeInTheDocument()
      expect(screen.queryByTestId(FIRST_ROW_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByText(NO_PRODUCT_TITLE)).not.toBeInTheDocument()
    })

    it('WHEN the user cannot see products THEN reads and shows none', () => {
      renderWith(MappableTypeEnum.Product, { canViewProducts: false })

      expect(mockGetProductsList).not.toHaveBeenCalled()
      expect(screen.queryByText('API calls')).not.toBeInTheDocument()
      expect(screen.queryByPlaceholderText(SEARCH_PRODUCTS)).not.toBeInTheDocument()
    })
  })
})
