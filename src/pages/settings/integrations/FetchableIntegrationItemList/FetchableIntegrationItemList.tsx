import { PaginatedContent } from '~/components/designSystem/Pagination'
import { MappableTypeEnum } from '~/generated/graphql'
import { FetchIntegrationItemsListProps } from '~/pages/settings/integrations/FetchableIntegrationItemList/types'
import {
  IntegrationItem,
  IntegrationItemsTable,
} from '~/pages/settings/integrations/IntegrationItem'

import FetchableIntegrationItemEmpty from './FetchableIntegrationItemEmpty'
import FetchableIntegrationItemError from './FetchableIntegrationItemError'

const FetchableIntegrationItemList = ({
  integrationId,
  data,
  fetchMore,
  hasError,
  searchTerm,
  isLoading,
  openIntegrationMapItemDrawer,
  createRoute,
  mappableType,
  provider,
  firstColumnName,
  displayBillingEntities,
}: FetchIntegrationItemsListProps) => {
  const itemsToDisplay = data?.collection || []

  // Only show loading state when no data exists yet to preserve scroll position during background refetches
  const showLoadingState = isLoading && !itemsToDisplay.length

  const metadata = data?.metadata

  const displayCorrectState = () => {
    if (!showLoadingState && !!hasError) {
      return <FetchableIntegrationItemError hasSearchTerm={!!searchTerm} />
    }

    if (!showLoadingState && !itemsToDisplay.length) {
      return (
        <FetchableIntegrationItemEmpty
          hasSearchTerm={!!searchTerm}
          createRoute={createRoute}
          type={mappableType}
        />
      )
    }

    const paginationMetadata =
      metadata && 'currentPage' in metadata && 'totalPages' in metadata && 'totalCount' in metadata
        ? {
            currentPage: metadata.currentPage,
            totalPages: metadata.totalPages,
            totalCount: metadata.totalCount,
          }
        : undefined

    const formattedItems: Array<IntegrationItem> = itemsToDisplay.map((itemToDisplay) => {
      let icon: 'box' | 'percentage' | 'pulse' | 'puzzle' = 'pulse'

      if (mappableType === MappableTypeEnum.AddOn) icon = 'puzzle'
      if (mappableType === MappableTypeEnum.Product) icon = 'box'
      if (mappableType === MappableTypeEnum.Tax) icon = 'percentage'

      return {
        id: itemToDisplay.id,
        label: itemToDisplay.name,
        description: itemToDisplay.code,
        mappingType: mappableType,
        integrationMappings: itemToDisplay.integrationMappings,
        icon,
      }
    })

    return (
      <PaginatedContent
        insetPager
        metadata={paginationMetadata}
        loading={isLoading}
        onPageChange={(page) => fetchMore({ variables: { page } })}
      >
        <IntegrationItemsTable
          integrationId={integrationId}
          openIntegrationMapItemDrawer={openIntegrationMapItemDrawer}
          provider={provider}
          items={formattedItems}
          firstColumnName={firstColumnName}
          displayBillingEntities={displayBillingEntities}
          isLoading={showLoadingState}
        />
      </PaginatedContent>
    )
  }

  return <>{displayCorrectState()}</>
}

export default FetchableIntegrationItemList
