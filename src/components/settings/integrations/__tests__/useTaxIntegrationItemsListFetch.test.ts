import { renderHook } from '@testing-library/react'

import { MappableTypeEnum } from '~/generated/graphql'

import { SelectedItemTypeEnum } from '../useIntegrationItemsListSelection'
import { useTaxIntegrationItemsListFetch } from '../useTaxIntegrationItemsListFetch'

const getDefaultItems = jest.fn()
const getAddonList = jest.fn()
const getBillableMetricsList = jest.fn()
const getProductsList = jest.fn()

type Selection = Pick<
  Parameters<typeof useTaxIntegrationItemsListFetch>[0],
  'selectedItemType' | 'canViewProducts' | 'canViewLegacyMappingTypes'
>

const legacySelection = (selectedItemType: Selection['selectedItemType']): Selection => ({
  selectedItemType,
  canViewProducts: false,
  canViewLegacyMappingTypes: true,
})

describe('useTaxIntegrationItemsListFetch', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN a list with every item type', () => {
    const renderFetch = (selection: Selection) =>
      renderHook(() =>
        useTaxIntegrationItemsListFetch({
          integrationId: 'integration-1',
          ...selection,
          getDefaultItems,
          getAddonList,
          addonLoading: false,
          getBillableMetricsList,
          billableMetricsLoading: false,
          getProductsList,
          productsLoading: false,
        }),
      )

    const lists: Array<[Selection['selectedItemType'], jest.Mock]> = [
      [SelectedItemTypeEnum.Default, getDefaultItems],
      [MappableTypeEnum.AddOn, getAddonList],
      [MappableTypeEnum.BillableMetric, getBillableMetricsList],
    ]

    it.each(lists)(
      'WHEN %s is selected THEN fetches that list only',
      (selectedItemType, expectedQuery) => {
        renderFetch(legacySelection(selectedItemType))

        const queries = [getDefaultItems, getAddonList, getBillableMetricsList, getProductsList]

        expect(expectedQuery).toHaveBeenCalledTimes(1)
        queries
          .filter((query) => query !== expectedQuery)
          .forEach((query) => expect(query).not.toHaveBeenCalled())
      },
    )
  })

  describe('GIVEN a list that only maps products', () => {
    const renderFetch = (selection: Selection) =>
      renderHook(() =>
        useTaxIntegrationItemsListFetch({
          integrationId: 'integration-1',
          ...selection,
          getDefaultItems,
          getProductsList,
          productsLoading: false,
        }),
      )

    it('WHEN the products are selected THEN fetches them', () => {
      renderFetch({
        selectedItemType: MappableTypeEnum.Product,
        canViewProducts: true,
        canViewLegacyMappingTypes: false,
      })

      expect(getProductsList).toHaveBeenCalledTimes(1)
      expect(getDefaultItems).not.toHaveBeenCalled()
    })

    const legacyTypes: Array<Selection['selectedItemType']> = [
      MappableTypeEnum.AddOn,
      MappableTypeEnum.BillableMetric,
    ]

    it.each(legacyTypes)('WHEN a %s link is opened THEN fetches nothing', (selectedItemType) => {
      const { result } = renderFetch(legacySelection(selectedItemType))

      expect(getDefaultItems).not.toHaveBeenCalled()
      expect(getProductsList).not.toHaveBeenCalled()
      expect(result.current.isLoadingAddons).toBe(false)
      expect(result.current.isLoadingBillableMetrics).toBe(false)
    })

    it('WHEN the products are selected without the right to see them THEN fetches nothing', () => {
      renderFetch({
        selectedItemType: MappableTypeEnum.Product,
        canViewProducts: false,
        canViewLegacyMappingTypes: false,
      })

      expect(getProductsList).not.toHaveBeenCalled()
    })
  })
})
