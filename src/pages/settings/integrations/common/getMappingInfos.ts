import { IntegrationTypeEnum, MappableTypeEnum } from '~/generated/graphql'

import { STRIPE_MAPPING_PROVIDER } from './const'
import { isItemMapping } from './isItemMapping'
import { ItemMapping, MappingListProvider } from './types'

const isXeroTaxMapping = (
  itemMapping: unknown,
  provider: MappingListProvider,
): itemMapping is Extract<ItemMapping, { externalId: string }> =>
  provider === IntegrationTypeEnum.Xero &&
  typeof itemMapping === 'object' &&
  itemMapping !== null &&
  'mappableType' in itemMapping &&
  itemMapping.mappableType === MappableTypeEnum.Tax &&
  'externalId' in itemMapping &&
  typeof itemMapping.externalId === 'string'

/**
 * Get mapping information for a specific item mapping and integration provider.
 * @param itemMapping unknown The item mapping to test
 * @param provider MappingListProvider The integration provider
 * @returns A formatted object containing the mapping info or undefined if the itemMapping is invalid
 */
export const getMappingInfos = (
  itemMapping: unknown,
  provider: MappingListProvider,
): { id: string | undefined; name: string } | undefined => {
  // A Xero tax type has no name nor account code
  if (isXeroTaxMapping(itemMapping, provider)) {
    return { id: undefined, name: itemMapping.externalId }
  }

  if (!isItemMapping(itemMapping) || !itemMapping.id) {
    return undefined
  }

  const authorizedProviders: MappingListProvider[] = [
    IntegrationTypeEnum.Anrok,
    IntegrationTypeEnum.Avalara,
    IntegrationTypeEnum.Fonoa,
    IntegrationTypeEnum.Netsuite,
    IntegrationTypeEnum.Quickbooks,
    IntegrationTypeEnum.Xero,
    STRIPE_MAPPING_PROVIDER,
  ]

  if (!authorizedProviders.includes(provider)) {
    return undefined
  }

  if (provider === IntegrationTypeEnum.Xero) {
    return {
      id: itemMapping.externalAccountCode ?? undefined,
      name: itemMapping.externalName ?? '',
    }
  }

  return {
    id: itemMapping.externalId ?? undefined,
    name: itemMapping.externalName ?? '',
  }
}
