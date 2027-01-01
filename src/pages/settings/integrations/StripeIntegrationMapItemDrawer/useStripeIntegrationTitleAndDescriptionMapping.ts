import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { isDefaultMappingInMappableContext } from '~/pages/settings/integrations/common'

import { StripeIntegrationMapItemDrawerProps } from './types'

export const useStripeIntegrationTitleAndDescriptionMapping = () => {
  const { translate } = useInternationalization()
  const integrationType = translate('text_62b1edddbf5f461ab971277d')

  const getTitleAndDescription = (
    drawerProps: StripeIntegrationMapItemDrawerProps | undefined,
  ): { title: string; description: string } => {
    switch (drawerProps?.type) {
      case MappableTypeEnum.Product:
        return {
          title: translate('text_1791824479972csd47bqgz26', {
            integrationType,
            productName: isDefaultMappingInMappableContext(drawerProps)
              ? drawerProps.itemMappings.default.lagoMappableName
              : '',
          }),
          description: translate('text_179182447997277lnl7262dw', { integrationType }),
        }
      case MappingTypeEnum.PrepaidCredit:
        return {
          title: translate('text_6668821d94e4da4dfd8b3884', { integrationType }),
          description: translate('text_6668821d94e4da4dfd8b389a', { integrationType }),
        }
      default:
        return { title: '', description: '' }
    }
  }

  return { getTitleAndDescription }
}
