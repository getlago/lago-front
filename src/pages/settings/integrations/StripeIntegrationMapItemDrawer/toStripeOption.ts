import { BasicComboBoxData } from '~/components/form'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'

type StripeOptionSource = {
  externalId: string
  externalName?: string | null
}

// Tax stays in Stripe, which reads the tax code from the product: a mapping carries no account code.
export const toStripeOption = ({
  externalId,
  externalName,
}: StripeOptionSource): BasicComboBoxData => ({
  label: externalName || externalId,
  description: externalId,
  value: stringifyOptionValue({
    externalId,
    externalName: externalName || '',
    externalAccountCode: '',
  }),
})
