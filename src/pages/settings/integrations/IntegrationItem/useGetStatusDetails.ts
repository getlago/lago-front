import { StatusType } from '~/components/designSystem/Status'
import { IntegrationTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { getMappingInfos, ItemMapping } from '~/pages/settings/integrations/common'
import { MappingListProvider } from '~/pages/settings/integrations/common/types'

import { isNetsuiteIntegrationAdditionalItemsListFragment } from './isNetsuiteIntegrationAdditionalItemsListFragment'
import { IntegrationItemData } from './types'

const TAX_CODE_ERROR_LABEL_KEYS: Record<string, string> = {
  tax_code_not_found: 'text_1796058854764sum57ccqhri',
  tax_rate_must_be_zero: 'text_1796058854764rfvxk0w5n55',
}

export const useGetStatusDetails = () => {
  const { translate } = useInternationalization()

  const getStatusDetails = (
    item: IntegrationItemData,
    columnId: string | null,
    itemMapping: ItemMapping | undefined,
    provider: MappingListProvider,
  ): { type: StatusType; label: string } => {
    const mappingInfos = getMappingInfos(itemMapping, provider)

    const isNetsuiteCurrenciesMapping = isNetsuiteIntegrationAdditionalItemsListFragment(
      item,
      itemMapping,
    )

    if (isNetsuiteCurrenciesMapping) {
      if (!itemMapping.currencies || itemMapping.currencies.length === 0) {
        return {
          type: StatusType.warning,
          label: translate('text_6630e3210c13c500cd398e9a'),
        }
      }

      return {
        type: StatusType.success,
        label: translate('text_17272714562192y06u5okvo4'),
      }
    }

    // No mapping info for a billing entity
    if (!mappingInfos) {
      if (columnId !== null) {
        return { type: StatusType.disabled, label: translate('text_65281f686a80b400c8e2f6d1') }
      }

      // No default mapping
      return { type: StatusType.warning, label: translate('text_6630e3210c13c500cd398e9a') }
    }

    // QuickBooks re-checks a saved tax code against the last sync: it may have gained a rate or
    // been removed since, and invoices then fail to sync until the mapping is fixed.
    const taxCodeErrorKey =
      provider === IntegrationTypeEnum.Quickbooks &&
      !!itemMapping &&
      'taxCodeError' in itemMapping &&
      typeof itemMapping.taxCodeError === 'string'
        ? TAX_CODE_ERROR_LABEL_KEYS[itemMapping.taxCodeError]
        : undefined

    if (taxCodeErrorKey) {
      return {
        type: StatusType.warning,
        label: translate(taxCodeErrorKey, {
          taxCodeName: mappingInfos.name || mappingInfos.id,
        }),
      }
    }

    if (!!mappingInfos && !mappingInfos.name) {
      return { type: StatusType.success, label: translate('text_17272714562192y06u5okvo4') }
    }

    return {
      type: StatusType.success,
      label: `${mappingInfos.name}${!!mappingInfos.id ? ` (${mappingInfos.id})` : ''}`,
    }
  }

  return { getStatusDetails }
}
