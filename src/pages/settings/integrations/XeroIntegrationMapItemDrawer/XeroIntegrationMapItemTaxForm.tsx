import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import { xeroMappingDefaultValues } from './validationSchema'

export const XeroIntegrationMapItemTaxForm = withForm({
  defaultValues: xeroMappingDefaultValues,
  props: {
    billingEntityKey: '',
  },
  render: function XeroIntegrationMapItemTaxFormRender({ form, billingEntityKey }) {
    const { translate } = useInternationalization()

    return (
      <form.AppField name={`${billingEntityKey}.selectedElementValue`}>
        {(field) => (
          <field.TextInputField
            autoComplete="off"
            label={translate('text_1797417654278sm4e6vc05qm')}
            placeholder={translate('text_17974176542782c7hb998niz')}
          />
        )}
      </form.AppField>
    )
  },
})
