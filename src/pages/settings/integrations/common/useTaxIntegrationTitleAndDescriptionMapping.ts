import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { isDefaultMappingInMappableContext } from './isDefaultMappingInMappableContext'
import type { MappableIntegrationMapItemDrawerData } from './types'

type TaxIntegrationTitleAndDescriptionKeys = {
  /** Translation key of the integration name, such as "Anrok" */
  integrationType: string
  /** Translation keys of the descriptions, each given the integration name */
  fallbackItemDescription: string
  billableMetricDescription: string
}

/** Title and description of the mapping drawer of a tax integration */
export const useTaxIntegrationTitleAndDescriptionMapping = (
  keys: TaxIntegrationTitleAndDescriptionKeys,
) => {
  const { translate } = useInternationalization()
  const integrationType = translate(keys.integrationType)

  const getTitleAndDescription = (
    dataToTest: MappableIntegrationMapItemDrawerData | undefined,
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
          description: translate(keys.fallbackItemDescription, { integrationType }),
        }
      case MappingTypeEnum.MinimumCommitment:
        return {
          title: translate('text_6668821d94e4da4dfd8b3822', {
            integrationType,
          }),
          description: translate('text_6668821d94e4da4dfd8b382e', {
            integrationType,
          }),
        }
      case MappingTypeEnum.PrepaidCredit:
        return {
          title: translate('text_6668821d94e4da4dfd8b3884', {
            integrationType,
          }),
          description: translate('text_6668821d94e4da4dfd8b389a', {
            integrationType,
          }),
        }
      case MappingTypeEnum.SubscriptionFee:
        return {
          title: translate('text_666886c73a2ea34eb2aa3e33', {
            integrationType,
          }),
          description: translate('text_666886c73a2ea34eb2aa3e34', {
            integrationType,
          }),
        }
      case MappableTypeEnum.AddOn:
        return {
          title: translate('text_6668821d94e4da4dfd8b3820', {
            addOnName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
            integrationType,
          }),
          description: translate('text_6668821d94e4da4dfd8b382c', {
            integrationType,
          }),
        }
      case MappableTypeEnum.BillableMetric:
        return {
          title: translate('text_6668821d94e4da4dfd8b3824', {
            billableMetricName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
            integrationType,
          }),
          description: translate(keys.billableMetricDescription, { integrationType }),
        }
      case MappableTypeEnum.Product:
        return {
          title: translate('text_1791824479972csd47bqgz26', {
            productName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
            integrationType,
          }),
          description: translate('text_179182447997277lnl7262dw', {
            integrationType,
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
