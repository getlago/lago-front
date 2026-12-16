import { gql } from '@apollo/client'
import Stack from '@mui/material/Stack'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

import { Button } from '~/components/designSystem/Button'
import { Popper } from '~/components/designSystem/Popper'
import { Typography } from '~/components/designSystem/Typography'
import { SearchInput } from '~/components/SearchInput'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  MappableTypeEnum,
  useGetAddOnsForXeroItemsListLazyQuery,
  useGetBillableMetricsForXeroItemsListLazyQuery,
  useGetTaxesForXeroItemsListLazyQuery,
  useGetXeroIntegrationCollectionMappingsLazyQuery,
  XeroIntegrationItemsListAddonsFragmentDoc,
  XeroIntegrationItemsListBillableMetricsFragmentDoc,
  XeroIntegrationItemsListDefaultFragmentDoc,
  XeroIntegrationItemsListTaxesFragmentDoc,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useDebouncedSearch } from '~/hooks/useDebouncedSearch'
import { useXeroIntegrationMapItemDrawer } from '~/pages/settings/integrations/XeroIntegrationMapItemDrawer'
import { MenuPopper } from '~/styles'

import XeroIntegrationItemsListAddons from './XeroIntegrationItemsListAddons'
import XeroIntegrationItemsListBillableMetrics from './XeroIntegrationItemsListBillableMetrics'
import XeroIntegrationItemsListDefault from './XeroIntegrationItemsListDefault'
import XeroIntegrationItemsListTaxes from './XeroIntegrationItemsListTaxes'

const SelectedItemTypeEnum = {
  Default: 'Default',
  [MappableTypeEnum.AddOn]: 'AddOn',
  [MappableTypeEnum.BillableMetric]: 'BillableMetric',
  [MappableTypeEnum.Tax]: 'Tax',
} as const

const SelectedItemTypeEnumTranslation = {
  Default: 'text_65281f686a80b400c8e2f6d1',
  [MappableTypeEnum.AddOn]: 'text_629728388c4d2300e2d3801a',
  [MappableTypeEnum.BillableMetric]: 'text_623b497ad05b960101be3438',
  [MappableTypeEnum.Tax]: 'text_645bb193927b375079d28a8f',
} as const

gql`
  fragment XeroIntegrationItems on XeroIntegration {
    id # integrationId received in props
  }

  query getXeroIntegrationCollectionMappings($integrationId: ID!) {
    integrationCollectionMappings(integrationId: $integrationId) {
      collection {
        id
        ...XeroIntegrationItemsListDefault
      }
    }
  }

  query getAddOnsForXeroItemsList(
    $page: Int
    $limit: Int
    $searchTerm: String
    # integrationId used in item list fragment
    $integrationId: ID!
  ) {
    addOns(page: $page, limit: $limit, searchTerm: $searchTerm) {
      metadata {
        currentPage
        totalPages
        totalCount
      }
      collection {
        id
        ...XeroIntegrationItemsListAddons
      }
    }
  }

  query getBillableMetricsForXeroItemsList(
    $page: Int
    $limit: Int
    $searchTerm: String
    # integrationId used in item list fragment
    $integrationId: ID!
  ) {
    billableMetrics(page: $page, limit: $limit, searchTerm: $searchTerm) {
      metadata {
        currentPage
        totalPages
        totalCount
      }
      collection {
        id
        ...XeroIntegrationItemsListBillableMetrics
      }
    }
  }

  query getTaxesForXeroItemsList(
    $page: Int
    $limit: Int
    $searchTerm: String
    # integrationId used in item list fragment
    $integrationId: ID!
  ) {
    taxes(page: $page, limit: $limit, searchTerm: $searchTerm) {
      metadata {
        currentPage
        totalPages
        totalCount
      }
      collection {
        id
        ...XeroIntegrationItemsListTaxes
      }
    }
  }

  ${XeroIntegrationItemsListDefaultFragmentDoc}
  ${XeroIntegrationItemsListAddonsFragmentDoc}
  ${XeroIntegrationItemsListBillableMetricsFragmentDoc}
  ${XeroIntegrationItemsListTaxesFragmentDoc}
`

const XeroIntegrationItemsList = ({ integrationId }: { integrationId: string }) => {
  const { translate } = useInternationalization()
  const { openDrawer: openIntegrationMapItemDrawer } = useXeroIntegrationMapItemDrawer()
  const [searchParams, setSearchParams] = useSearchParams({
    item_type: SelectedItemTypeEnum.Default,
  })
  const [selectedItemType, setSelectedItemType] = useState<keyof typeof SelectedItemTypeEnum>(
    searchParams.get('item_type') as keyof typeof SelectedItemTypeEnum,
  )

  useEffect(() => {
    // Update url with the search param depending on the selected item type
    setSearchParams({ item_type: selectedItemType })
  }, [selectedItemType, setSearchParams])

  const [
    getDefaultItems,
    {
      data: collectionMappingData,
      loading: collectionMappingLoading,
      error: collectionMappingError,
    },
  ] = useGetXeroIntegrationCollectionMappingsLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      integrationId,
    },
  })

  const [
    getAddonList,
    {
      data: addonData,
      loading: addonLoading,
      error: addonError,
      variables: addonVariables,
      fetchMore: fetchMoreAddons,
    },
  ] = useGetAddOnsForXeroItemsListLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      limit: DEFAULT_PAGE_SIZE,
      integrationId,
    },
  })

  const [
    getBillableMetricsList,
    {
      data: billableMetricsData,
      loading: billableMetricsLoading,
      error: billableMetricsError,
      variables: billableMetricsVariables,
      fetchMore: fetchMoreBillableMetrics,
    },
  ] = useGetBillableMetricsForXeroItemsListLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      limit: DEFAULT_PAGE_SIZE,
      integrationId,
    },
  })

  const [
    getTaxesList,
    {
      data: taxesData,
      loading: taxesLoading,
      error: taxesError,
      variables: taxesVariables,
      fetchMore: fetchMoreTaxes,
    },
  ] = useGetTaxesForXeroItemsListLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      limit: DEFAULT_PAGE_SIZE,
      integrationId,
    },
  })

  const { debouncedSearch: debouncedSearchAddons, isLoading: isLoadingAddons } = useDebouncedSearch(
    getAddonList,
    addonLoading,
  )

  const { debouncedSearch: debouncedSearchBillableMetrics, isLoading: isLoadingBillableMetrics } =
    useDebouncedSearch(getBillableMetricsList, billableMetricsLoading)

  const { debouncedSearch: debouncedSearchTaxes, isLoading: isLoadingTaxes } = useDebouncedSearch(
    getTaxesList,
    taxesLoading,
  )

  // handling data fetching
  useEffect(() => {
    if (!integrationId) return

    if (selectedItemType === SelectedItemTypeEnum.Default) {
      getDefaultItems()
    } else if (selectedItemType === MappableTypeEnum.AddOn) {
      getAddonList()
    } else if (selectedItemType === MappableTypeEnum.BillableMetric) {
      getBillableMetricsList()
    } else if (selectedItemType === MappableTypeEnum.Tax) {
      getTaxesList()
    }
  }, [
    integrationId,
    selectedItemType,
    getAddonList,
    getDefaultItems,
    getBillableMetricsList,
    getTaxesList,
  ])

  return (
    <>
      <div className="flex h-nav items-center justify-between px-12 shadow-b">
        <Stack direction="row" gap={3} alignItems="center">
          <Typography variant="body" color="grey600">
            {translate('text_6630e3210c13c500cd398e95')}
          </Typography>
          <Popper
            PopperProps={{ placement: 'bottom-end' }}
            opener={
              <Button endIcon="chevron-down" variant="secondary">
                {translate(SelectedItemTypeEnumTranslation[selectedItemType])}
              </Button>
            }
          >
            {({ closePopper }) => (
              <MenuPopper>
                <Button
                  variant="quaternary"
                  fullWidth
                  align="left"
                  onClick={() => {
                    setSelectedItemType(SelectedItemTypeEnum.Default)
                    closePopper()
                  }}
                >
                  {translate('text_65281f686a80b400c8e2f6d1')}
                </Button>
                <Button
                  variant="quaternary"
                  align="left"
                  fullWidth
                  onClick={() => {
                    setSelectedItemType(MappableTypeEnum.AddOn)
                    closePopper()
                  }}
                >
                  {translate('text_629728388c4d2300e2d3801a')}
                </Button>
                <Button
                  variant="quaternary"
                  align="left"
                  fullWidth
                  onClick={() => {
                    setSelectedItemType(MappableTypeEnum.BillableMetric)
                    closePopper()
                  }}
                >
                  {translate('text_623b497ad05b960101be3438')}
                </Button>
                <Button
                  variant="quaternary"
                  align="left"
                  fullWidth
                  onClick={() => {
                    setSelectedItemType(MappableTypeEnum.Tax)
                    closePopper()
                  }}
                >
                  {translate('text_645bb193927b375079d28a8f')}
                </Button>
              </MenuPopper>
            )}
          </Popper>
        </Stack>

        {selectedItemType === MappableTypeEnum.AddOn && (
          <SearchInput
            onChange={debouncedSearchAddons}
            placeholder={translate('text_63bee4e10e2d53912bfe4db8')}
          />
        )}
        {selectedItemType === MappableTypeEnum.BillableMetric && (
          <SearchInput
            onChange={debouncedSearchBillableMetrics}
            placeholder={translate('text_63ba9ee977a67c9693f50aea')}
          />
        )}
        {selectedItemType === MappableTypeEnum.Tax && (
          <SearchInput
            onChange={debouncedSearchTaxes}
            placeholder={translate('text_1797417654278292cdzvpn78')}
          />
        )}
      </div>

      {selectedItemType === SelectedItemTypeEnum.Default ? (
        <XeroIntegrationItemsListDefault
          defaultItems={collectionMappingData?.integrationCollectionMappings?.collection}
          integrationId={integrationId}
          isLoading={collectionMappingLoading}
          hasError={!!collectionMappingError}
          openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
        />
      ) : (
        <>
          {selectedItemType === MappableTypeEnum.AddOn && (
            <XeroIntegrationItemsListAddons
              data={addonData}
              fetchMoreAddons={fetchMoreAddons}
              integrationId={integrationId}
              isLoading={isLoadingAddons}
              hasError={!!addonError}
              openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
              searchTerm={addonVariables?.searchTerm}
            />
          )}
          {selectedItemType === MappableTypeEnum.BillableMetric && (
            <XeroIntegrationItemsListBillableMetrics
              data={billableMetricsData}
              fetchMoreBillableMetrics={fetchMoreBillableMetrics}
              integrationId={integrationId}
              isLoading={isLoadingBillableMetrics}
              hasError={!!billableMetricsError}
              openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
              searchTerm={billableMetricsVariables?.searchTerm}
            />
          )}
          {selectedItemType === MappableTypeEnum.Tax && (
            <XeroIntegrationItemsListTaxes
              data={taxesData}
              fetchMoreTaxes={fetchMoreTaxes}
              integrationId={integrationId}
              isLoading={isLoadingTaxes}
              hasError={!!taxesError}
              openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
              searchTerm={taxesVariables?.searchTerm}
            />
          )}
        </>
      )}
    </>
  )
}

export default XeroIntegrationItemsList
