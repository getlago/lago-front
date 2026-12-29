import { BasicComboBoxData } from '~/components/form'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'

type FonoaOptionSource = {
  externalId: string
  externalName?: string | null
}

// A Fonoa tax code carries no account code: the label is its name, the code shows below it.
export const toFonoaOption = ({
  externalId,
  externalName,
}: FonoaOptionSource): BasicComboBoxData => ({
  label: externalName || externalId,
  description: externalId,
  value: stringifyOptionValue({
    externalId,
    externalName: externalName || '',
    externalAccountCode: '',
  }),
})
