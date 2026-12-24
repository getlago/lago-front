import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { isDefaultMappingInMappableContext } from '~/pages/settings/integrations/common'

import { FonoaIntegrationMapItemDrawerProps } from './types'

export const useFonoaIntegrationTitleAndDescriptionMapping = () => {
  const { translate } = useInternationalization()

  const getTitleAndDescription = (
    dataToTest: FonoaIntegrationMapItemDrawerProps | undefined,
    formType: MappableTypeEnum | MappingTypeEnum | undefined,
  ): { title: string; description: string } => {
    if (!dataToTest || !formType)
      return {
        title: '',
        description: '',
      }

    switch (formType) {
      case MappingTypeEnum.FallbackItem:
        return {
          title: translate('text_6630e51df0a194013daea61f'),
          description: translate('text_1797889460615kjy2yamdr2r'),
        }
      case MappingTypeEnum.MinimumCommitment:
        return {
          title: translate('text_6668821d94e4da4dfd8b3822', {
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
          description: translate('text_6668821d94e4da4dfd8b382e', {
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
        }
      case MappingTypeEnum.PrepaidCredit:
        return {
          title: translate('text_6668821d94e4da4dfd8b3884', {
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
          description: translate('text_6668821d94e4da4dfd8b389a', {
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
        }
      case MappingTypeEnum.SubscriptionFee:
        return {
          title: translate('text_666886c73a2ea34eb2aa3e33', {
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
          description: translate('text_666886c73a2ea34eb2aa3e34', {
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
        }
      case MappableTypeEnum.AddOn:
        return {
          title: translate('text_6668821d94e4da4dfd8b3820', {
            addOnName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
          description: translate('text_6668821d94e4da4dfd8b382c', {
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
        }
      case MappableTypeEnum.BillableMetric:
        return {
          title: translate('text_6668821d94e4da4dfd8b3824', {
            billableMetricName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
          description: translate('text_17978894606155cb2ht7zabb'),
        }
      case MappableTypeEnum.Product:
        return {
          title: translate('text_1791824479972csd47bqgz26', {
            productName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
          description: translate('text_179182447997277lnl7262dw', {
            integrationType: translate('text_1797889460615oax2kituk62'),
          }),
        }
      default:
        return { title: '', description: '' }
    }
  }

  return {
    getTitleAndDescription,
  }
}
