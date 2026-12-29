import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import FonoaIntegrationItemsList from '../FonoaIntegrationItemsList'

const mockGetDefaultItems = jest.fn()
const mockGetAddonList = jest.fn()
const mockGetBillableMetricsList = jest.fn()
const mockGetProductsList = jest.fn()
const mockSelection = jest.fn()

const mockCollectionMappings = {
  data: {
    integrationCollectionMappings: {
      collection: [
        {
          __typename: 'CollectionMapping',
          id: 'mapping-1',
          mappingType: MappingTypeEnum.FallbackItem,
          externalId: 'TC-1',
          externalName: 'Standard rate',
          billingEntityId: null,
        },
      ],
    },
  },
  loading: false,
  error: undefined,
}

const mockEmptyList = {
  data: undefined,
  loading: false,
  error: undefined,
  fetchMore: jest.fn(),
  variables: {},
}

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetFonoaIntegrationCollectionMappingsLazyQuery: () => [
    mockGetDefaultItems,
    mockCollectionMappings,
  ],
  useGetAddOnsForFonoaItemsListLazyQuery: () => [mockGetAddonList, mockEmptyList],
  useGetBillableMetricsForFonoaItemsListLazyQuery: () => [
    mockGetBillableMetricsList,
    mockEmptyList,
  ],
  useGetProductsForFonoaItemsListLazyQuery: () => [mockGetProductsList, mockEmptyList],
}))

jest.mock('../useIntegrationItemsListSelection', () => ({
  ...jest.requireActual('../useIntegrationItemsListSelection'),
  useIntegrationItemsListSelection: () => mockSelection(),
}))

const mockDefaultListProps = jest.fn()
const mockProductsListProps = jest.fn()

jest.mock('~/components/settings/integrations/FonoaIntegrationItemsListDefault', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockDefaultListProps(props)

    return null
  },
}))

jest.mock('~/components/settings/integrations/FonoaIntegrationItemsListProducts', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockProductsListProps(props)

    return null
  },
}))

jest.mock('~/pages/settings/integrations/FonoaIntegrationMapItemDrawer', () => ({
  useFonoaIntegrationMapItemDrawer: () => ({ openDrawer: jest.fn() }),
}))

const renderWith = (
  selectedItemType: string,
  { canViewProducts = false, canViewLegacyMappingTypes = true } = {},
) => {
  mockSelection.mockReturnValue({
    selectedItemType,
    setSelectedItemType: jest.fn(),
    canViewProducts,
    canViewLegacyMappingTypes,
  })

  return render(<FonoaIntegrationItemsList integrationId="integration-1" />)
}

describe('FonoaIntegrationItemsList', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the default items', () => {
    it('THEN should query the collection mappings and hand them to the default list', () => {
      renderWith('Default')

      expect(mockGetDefaultItems).toHaveBeenCalled()
      expect(mockDefaultListProps).toHaveBeenLastCalledWith(
        expect.objectContaining({
          integrationId: 'integration-1',
          defaultItems: mockCollectionMappings.data.integrationCollectionMappings.collection,
          isLoading: false,
          hasError: false,
          canViewLegacyMappings: true,
        }),
      )
    })
  })

  describe('GIVEN the add-ons', () => {
    it('THEN should query the add-ons list only', () => {
      renderWith(MappableTypeEnum.AddOn)

      expect(mockGetAddonList).toHaveBeenCalled()
      expect(mockGetDefaultItems).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the billable metrics', () => {
    it('THEN should query the billable metrics list only', () => {
      renderWith(MappableTypeEnum.BillableMetric)

      expect(mockGetBillableMetricsList).toHaveBeenCalled()
      expect(mockGetDefaultItems).not.toHaveBeenCalled()
    })

    it('THEN should not query it once the product catalog hides legacy types', () => {
      renderWith(MappableTypeEnum.BillableMetric, { canViewLegacyMappingTypes: false })

      expect(mockGetBillableMetricsList).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the products', () => {
    it('THEN should query the products list and render it', () => {
      renderWith(MappableTypeEnum.Product, {
        canViewProducts: true,
        canViewLegacyMappingTypes: false,
      })

      expect(mockGetProductsList).toHaveBeenCalled()
      expect(mockProductsListProps).toHaveBeenCalledWith(
        expect.objectContaining({ integrationId: 'integration-1', hasError: false }),
      )
    })

    it('THEN should not query them without the permission', () => {
      renderWith(MappableTypeEnum.Product, { canViewProducts: false })

      expect(mockGetProductsList).not.toHaveBeenCalled()
      expect(mockProductsListProps).not.toHaveBeenCalled()
    })
  })
})
