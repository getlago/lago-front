import { Typography } from '~/components/designSystem/Typography'
import { DrawerLayout } from '~/components/layouts/Drawer'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'
import BillingFields from '~/pages/createCustomers/billingAccordion/BillingFields'

import { BILLING_INFORMATION_FORM_DEFAULTS } from './validationSchema'

export const BillingInformationDrawerContent = withForm({
  defaultValues: BILLING_INFORMATION_FORM_DEFAULTS,
  render: function BillingInformationDrawerContentRender({ form }) {
    const { translate } = useInternationalization()

    return (
      <DrawerLayout.Wrapper>
        <DrawerLayout.Content>
          <DrawerLayout.Header
            title={translate('text_1796405859947i0xykhxxha1')}
            description={translate('text_17964058599479ps365pxw4v')}
          />

          <DrawerLayout.Section>
            <Typography variant="subhead1" color="grey700">
              {translate('text_1728377307159eu0ihwiyrf0')}
            </Typography>

            <form.AppField name="name">
              {(field) => (
                <field.TextInputField
                  label={translate('text_63ac86d797f728a87b2f9fb3')}
                  placeholder={translate('text_624efab67eb2570101d117c6')}
                />
              )}
            </form.AppField>

            <form.AppField name="legalName">
              {(field) => (
                <field.TextInputField
                  label={translate('text_6419c64eace749372fc72b17')}
                  placeholder={translate('text_626c0c09812bbc00e4c59e03')}
                />
              )}
            </form.AppField>

            <form.AppField name="taxIdentificationNumber">
              {(field) => (
                <field.TextInputField
                  label={translate('text_648053ee819b60364c675d05')}
                  placeholder={translate('text_648053ee819b60364c675d0b')}
                />
              )}
            </form.AppField>

            <form.AppField name="email">
              {(field) => (
                <field.TextInputField
                  label={translate('text_1728379586750vyjcpwgu27f')}
                  placeholder={translate('text_626c0c09812bbc00e4c59e0b')}
                />
              )}
            </form.AppField>
          </DrawerLayout.Section>

          <DrawerLayout.Section>
            <Typography variant="subhead1" color="grey700">
              {translate('text_626c0c301a16a600ea06148d')}
            </Typography>

            <BillingFields
              form={form}
              fields={{
                addressLine1: 'addressLine1',
                addressLine2: 'addressLine2',
                zipcode: 'zipcode',
                city: 'city',
                state: 'state',
                country: 'country',
              }}
            />
          </DrawerLayout.Section>
        </DrawerLayout.Content>
      </DrawerLayout.Wrapper>
    )
  },
})
