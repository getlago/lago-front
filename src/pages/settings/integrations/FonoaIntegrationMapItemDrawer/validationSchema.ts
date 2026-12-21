import { z } from 'zod'

import { extractOptionValue } from '~/pages/settings/integrations/common/extractOptionValue'
import { refineIntegrationMapItemEntries } from '~/pages/settings/integrations/IntegrationMapItemDrawer/validationSchema'

export const fonoaMappingValidationSchema = z
  .record(
    z.string(),
    z.object({
      selectedElementValue: z.string().optional(),
    }),
  )
  .superRefine(
    refineIntegrationMapItemEntries({
      isFilled: ({ selectedElementValue }) => !!selectedElementValue,
      getMissingFields: ({ selectedElementValue }) => {
        // A Fonoa tax code may have no label: its code alone identifies it.
        const { externalId } = extractOptionValue(selectedElementValue ?? '')

        if (externalId) return []

        return ['selectedElementValue']
      },
    }),
  )

export type FonoaMappingFormValues = z.infer<typeof fonoaMappingValidationSchema>

export const fonoaMappingDefaultValues: FonoaMappingFormValues = {
  default: {
    selectedElementValue: '',
  },
}
