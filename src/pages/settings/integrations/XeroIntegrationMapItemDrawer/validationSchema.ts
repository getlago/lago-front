import { z } from 'zod'

import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { extractOptionValue } from '~/pages/settings/integrations/common/extractOptionValue'
import { refineIntegrationMapItemEntries } from '~/pages/settings/integrations/IntegrationMapItemDrawer/validationSchema'

const INVALID_TAX_TYPE_MESSAGE = 'text_1797433330400rkhh6zm3s8b'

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

// Xero tax types are codes such as OUTPUT2 or TAX001, saved in uppercase. An empty value clears the mapping.
export const xeroTaxMappingValidationSchema = z.record(
  z.string(),
  z.object({
    selectedElementValue: z
      .string()
      .trim()
      .regex(/^[A-Z0-9]*$/i, { message: INVALID_TAX_TYPE_MESSAGE })
      .optional(),
  }),
)

export const getXeroMappingValidationSchema = (
  formType: MappableTypeEnum | MappingTypeEnum | undefined,
) =>
  formType === MappableTypeEnum.Tax ? xeroTaxMappingValidationSchema : xeroMappingValidationSchema

export type XeroMappingFormValues = z.infer<typeof xeroMappingValidationSchema>

export const xeroMappingDefaultValues: XeroMappingFormValues = {
  default: {
    selectedElementValue: '',
  },
}
