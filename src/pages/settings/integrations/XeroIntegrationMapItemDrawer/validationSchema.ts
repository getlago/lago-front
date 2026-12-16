import { z } from 'zod'

import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { extractOptionValue } from '~/pages/settings/integrations/common/extractOptionValue'
import { refineIntegrationMapItemEntries } from '~/pages/settings/integrations/IntegrationMapItemDrawer/validationSchema'

const xeroMappingSchema = z.record(
  z.string(),
  z.object({
    // Holds a stringified item option, or the typed tax type under a tax mapping
    selectedElementValue: z.string().optional(),
  }),
)

export const xeroMappingValidationSchema = xeroMappingSchema.superRefine(
  refineIntegrationMapItemEntries({
    isFilled: ({ selectedElementValue }) => !!selectedElementValue,
    getMissingFields: ({ selectedElementValue }) => {
      const { externalAccountCode, externalId, externalName } = extractOptionValue(
        selectedElementValue ?? '',
      )

      if (externalAccountCode && externalId && externalName) return []

      return ['selectedElementValue']
    },
  }),
)

export const getXeroMappingValidationSchema = (
  formType: MappableTypeEnum | MappingTypeEnum | undefined,
) => (formType === MappableTypeEnum.Tax ? xeroMappingSchema : xeroMappingValidationSchema)

export type XeroMappingFormValues = z.infer<typeof xeroMappingValidationSchema>

export const xeroMappingDefaultValues: XeroMappingFormValues = {
  default: {
    selectedElementValue: '',
  },
}
