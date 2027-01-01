import { IconName } from '~/components/designSystem/Icon'
import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import {
  ItemMapping,
  OpenMappableIntegrationMapItemDrawer,
} from '~/pages/settings/integrations/common'
import { MappingListProvider } from '~/pages/settings/integrations/common/types'
import { NetsuiteAdditionalMappingDrawerProps } from '~/pages/settings/integrations/NetsuiteAdditionalMappings/types'

type IntegrationMappings = Array<ItemMapping> | undefined | null

export type IntegrationItem = {
  id: string
  icon: IconName
  label: string
  description: string
  mappingType: MappingTypeEnum | MappableTypeEnum
  integrationMappings: IntegrationMappings
}

export type IntegrationItemData = IntegrationItem & {
  id: string
}

export type IntegrationItemsTableProps = {
  integrationId: string
  items: Array<IntegrationItem>
  provider: MappingListProvider
  isLoading: boolean
  firstColumnName?: string
  displayBillingEntities?: boolean
} & (
  | {
      openIntegrationMapItemDrawer: OpenMappableIntegrationMapItemDrawer
      openCurrenciesMappingDrawer?: never
    }
  | {
      openIntegrationMapItemDrawer?: never
      openCurrenciesMappingDrawer: (drawerProps: NetsuiteAdditionalMappingDrawerProps) => void
    }
  // A list that only shows its mappings: its rows open nothing.
  | {
      openIntegrationMapItemDrawer?: never
      openCurrenciesMappingDrawer?: never
    }
)
