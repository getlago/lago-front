import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { isDefaultMappingInMappableContext } from '~/pages/settings/integrations/common'

import { QuickbooksIntegrationMapItemDrawerProps } from './types'

export const useQuickbooksIntegrationTitleAndDescriptionMapping = () => {
  const { translate } = useInternationalization()
  const integrationType = translate('text_179543424168937zditnx1d9')

  const withIntegrationType = (titleKey: string, descriptionKey: string) => ({
    title: translate(titleKey, { integrationType }),
    description: translate(descriptionKey, { integrationType }),
  })

  const getTitleAndDescription = (
    dataToTest: QuickbooksIntegrationMapItemDrawerProps | undefined,
    formType: MappableTypeEnum | MappingTypeEnum | undefined,
  ): { title: string; description: string } => {
    if (!dataToTest || !formType)
      return {
        title: '',
        description: '',
      }

    switch (formType) {
      case MappingTypeEnum.Coupon:
        return withIntegrationType('text_6630e57386f8a700a3318cc8', 'text_6630e57386f8a700a3318cc9')
      case MappingTypeEnum.CreditNote:
        return withIntegrationType('text_66461b36b4b38c006e8b5067', 'text_66461b36b4b38c006e8b5068')
      case MappingTypeEnum.FallbackItem:
        return {
          title: translate('text_6630e51df0a194013daea61f'),
          description: translate('text_6668821d94e4da4dfd8b3890', { integrationType }),
        }
      case MappingTypeEnum.MinimumCommitment:
        return withIntegrationType('text_6668821d94e4da4dfd8b3822', 'text_6668821d94e4da4dfd8b382e')
      case MappingTypeEnum.PrepaidCredit:
        return withIntegrationType('text_6668821d94e4da4dfd8b3884', 'text_6668821d94e4da4dfd8b389a')
      case MappingTypeEnum.SubscriptionFee:
        return withIntegrationType('text_666886c73a2ea34eb2aa3e33', 'text_666886c73a2ea34eb2aa3e34')
      case MappingTypeEnum.Tax:
        return withIntegrationType('text_1796058854764fqlexy8sx3t', 'text_1796058854764wrx0yrqz8to')
      case MappingTypeEnum.Account:
        return withIntegrationType('text_6672ebb8b1b50be550ecca50', 'text_6672ebb8b1b50be550ecca58')
      case MappingTypeEnum.RefundAccount:
        return withIntegrationType('text_1796820514540rb06rps3mkp', 'text_17968205145400rn79ils7uo')
      case MappableTypeEnum.AddOn:
        return {
          title: translate('text_6668821d94e4da4dfd8b3820', {
            integrationType,
            addOnName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
          }),
          description: translate('text_6668821d94e4da4dfd8b382c', {
            integrationType,
          }),
        }
      case MappableTypeEnum.BillableMetric:
        return {
          title: translate('text_6668821d94e4da4dfd8b3824', {
            integrationType,
            billableMetricName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
          }),
          description: translate('text_6668821d94e4da4dfd8b3830', {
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
