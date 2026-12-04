import { Typography } from '~/components/designSystem/Typography'
import { TextInput } from '~/components/form'
import { BasicComboBoxData } from '~/components/form/ComboBox/types'
import { BasicMultipleComboBoxData } from '~/components/form/MultipleComboBox/types'
import NameAndCodeGroup from '~/components/form/NameAndCodeGroup/NameAndCodeGroup'
import {
  getX402Environment,
  getX402EnvironmentNotEnabledTranslation,
  X402_ENVIRONMENT_TRANSLATIONS,
  X402_NETWORKS,
  X402EnvironmentEnum,
} from '~/components/settings/integrations/x402Connection'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import { x402DefaultValues } from './validationSchema'

const X402ConnectionFields = withForm({
  defaultValues: x402DefaultValues,
  props: { isEdition: false, enabledEnvironment: X402EnvironmentEnum.Testnet, isSandbox: false },
  render: function Render({ form, isEdition, enabledEnvironment, isSandbox }) {
    const { translate } = useInternationalization()

    const environmentOption = (
      environment: X402EnvironmentEnum,
      descriptionKey: string,
    ): BasicComboBoxData => {
      const isEnabled = environment === enabledEnvironment

      return {
        value: environment,
        label: translate(X402_ENVIRONMENT_TRANSLATIONS[environment]),
        description: translate(
          isEnabled
            ? descriptionKey
            : getX402EnvironmentNotEnabledTranslation(environment, isSandbox),
        ),
        disabled: !isEnabled,
      }
    }

    const networkOptions = (environment: string): BasicMultipleComboBoxData[] =>
      X402_NETWORKS.filter((network) => network.environment === environment).map((network) => ({
        value: network.id,
        label: network.name,
        description: `${network.family.toUpperCase()} ${translate(
          network.environment === X402EnvironmentEnum.Mainnet
            ? 'text_1793132394869qwdol6ok2cm'
            : 'text_179313239486902oyq8t2y3u',
        )} - ${network.id}`,
      }))

    return (
      <div className="flex flex-col gap-6 p-8">
        <NameAndCodeGroup
          form={form}
          fields={{ name: 'name', code: 'code' }}
          disableAutoGenerateCode={isEdition}
          nameProps={{
            label: translate('text_6584550dc4cec7adf861504d'),
            placeholder: translate('text_6584550dc4cec7adf861504f'),
          }}
          codeProps={{
            label: translate('text_6584550dc4cec7adf8615051'),
            placeholder: translate('text_6584550dc4cec7adf8615053'),
          }}
        />

        <form.AppField name="cdpApiKeyId">
          {(field) => (
            <field.TextInputField
              description={isEdition ? translate('text_179313398974898xp846n9y5') : undefined}
              label={translate('text_1793132394868pwqbx90cf8b')}
              placeholder={translate('text_17931323948680vgx0wpgnrf')}
            />
          )}
        </form.AppField>

        <form.AppField name="cdpApiKeySecret">
          {(field) => (
            <field.TextInputField
              password
              description={isEdition ? translate('text_179313398974898xp846n9y5') : undefined}
              label={translate('text_1793132394868dszn9rlgiw7')}
              placeholder={translate('text_17931323948681jv834fwapk')}
            />
          )}
        </form.AppField>

        <TextInput
          name="asset"
          disabled
          value="USDC"
          label={translate('text_17931323948681cl90eupqde')}
        />

        <form.AppField
          name="environment"
          listeners={{
            // Networks of the other environment are dropped: a connection never mixes them.
            onChange: ({ value: environment }) => {
              form.setFieldValue(
                'networks',
                form.state.values.networks.filter(
                  ({ value: network }) => getX402Environment([network]) === environment,
                ),
              )
            },
          }}
        >
          {(field) => (
            <field.ComboBoxField
              PopperProps={{ displayInDialog: true }}
              disableClearable
              sortValues={false}
              virtualized={false}
              label={translate('text_1793132394869v0rsl99wkms')}
              placeholder={translate('text_179313239486959hb2v39qfq')}
              data={[
                environmentOption(X402EnvironmentEnum.Testnet, 'text_1793132394869g990pgm13dz'),
                environmentOption(X402EnvironmentEnum.Mainnet, 'text_1793132394869g0lp95omsra'),
              ]}
            />
          )}
        </form.AppField>

        <form.Subscribe selector={(state) => state.values.environment}>
          {(environment) => (
            <form.AppField name="networks">
              {(field) => (
                <field.MultipleComboBoxField
                  PopperProps={{ displayInDialog: true }}
                  disabled={!environment}
                  sortValues={false}
                  virtualized={false}
                  label={translate('text_1793132394869jd4bmw58fz1')}
                  placeholder={translate('text_1793132394869scxi2byzi8o')}
                  data={networkOptions(environment)}
                />
              )}
            </form.AppField>
          )}
        </form.Subscribe>

        <form.AppField name="evmPayoutAddress">
          {(field) => (
            <field.TextInputField
              label={translate('text_1793132394869qbewz38n7li')}
              placeholder={translate('text_1793132394869foz539ute16')}
            />
          )}
        </form.AppField>

        <form.AppField name="svmPayoutAddress">
          {(field) => (
            <field.TextInputField
              label={translate('text_1793132394869960hjrg0yla')}
              placeholder={translate('text_1793132394869zq69t7x6ktd')}
            />
          )}
        </form.AppField>

        <form.AppField name="allowedOrigins">
          {(field) => (
            <field.TextInputField
              multiline
              rows={4}
              label={translate('text_1793132394869zlqs0k1l2fm')}
              placeholder={translate('text_1793132394869cit1k4z7f5a')}
            />
          )}
        </form.AppField>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Typography variant="subhead1" color="grey700">
              {translate('text_1793132394869xvpiygh9ecn')}
            </Typography>
            <Typography variant="caption" color="grey600">
              {translate('text_1793132394869pgcan48dqvx')}
            </Typography>
          </div>

          <form.AppField name="autoCreateCustomers">
            {(field) => (
              <field.SwitchField
                label={translate('text_1793132394869hysrxau60dc')}
                subLabel={translate('text_1793132394869zunprn48m3z')}
              />
            )}
          </form.AppField>
        </div>
      </div>
    )
  },
})

export default X402ConnectionFields
