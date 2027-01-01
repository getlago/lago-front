import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const useStripeIntegrationTitleAndDescriptionMapping = () => {
  const { translate } = useInternationalization()
  const integrationType = translate('text_62b1edddbf5f461ab971277d')

  const getTitleAndDescription = (
    formType: MappableTypeEnum | MappingTypeEnum | undefined,
  ): { title: string; description: string } => {
    switch (formType) {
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
