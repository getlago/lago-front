import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { isDefaultMappingInMappableContext } from '~/pages/settings/integrations/common'

import { QuickbooksIntegrationMapItemDrawerProps } from './types'

export const useQuickbooksIntegrationTitleAndDescriptionMapping = () => {
  const { translate } = useInternationalization()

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
        return {
          title: translate('text_6630e57386f8a700a3318cc8', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
          description: translate('text_6630e57386f8a700a3318cc9', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappingTypeEnum.CreditNote:
        return {
          title: translate('text_66461b36b4b38c006e8b5067', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
          description: translate('text_66461b36b4b38c006e8b5068', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappingTypeEnum.FallbackItem:
        return {
          title: translate('text_6630e51df0a194013daea61f'),
          description: translate('text_6668821d94e4da4dfd8b3890', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappingTypeEnum.MinimumCommitment:
        return {
          title: translate('text_6668821d94e4da4dfd8b3822', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
          description: translate('text_6668821d94e4da4dfd8b382e', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappingTypeEnum.PrepaidCredit:
        return {
          title: translate('text_6668821d94e4da4dfd8b3884', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
          description: translate('text_6668821d94e4da4dfd8b389a', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappingTypeEnum.SubscriptionFee:
        return {
          title: translate('text_666886c73a2ea34eb2aa3e33', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
          description: translate('text_666886c73a2ea34eb2aa3e34', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappingTypeEnum.Tax:
        return {
          title: translate('text_1796058854764fqlexy8sx3t', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
          description: translate('text_1796058854764wrx0yrqz8to', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappingTypeEnum.Account:
        return {
          title: translate('text_6672ebb8b1b50be550ecca50', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
          description: translate('text_6672ebb8b1b50be550ecca58', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappableTypeEnum.AddOn:
        return {
          title: translate('text_6668821d94e4da4dfd8b3820', {
            integrationType: translate('text_179543424168937zditnx1d9'),
            addOnName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
          }),
          description: translate('text_6668821d94e4da4dfd8b382c', {
            integrationType: translate('text_179543424168937zditnx1d9'),
          }),
        }
      case MappableTypeEnum.BillableMetric:
        return {
          title: translate('text_6668821d94e4da4dfd8b3824', {
            integrationType: translate('text_179543424168937zditnx1d9'),
            billableMetricName: isDefaultMappingInMappableContext(dataToTest)
              ? dataToTest.itemMappings.default.lagoMappableName
              : '',
          }),
          description: translate('text_6668821d94e4da4dfd8b3830', {
            integrationType: translate('text_179543424168937zditnx1d9'),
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
