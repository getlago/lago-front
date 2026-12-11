import { useStore } from '@tanstack/react-form'

import { ParentConnections } from '~/components/connectionSelection/types'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import {
  VIEW_TYPE_INTEGRATIONS_CAPTION_KEYS,
  ViewTypeEnum,
} from '~/core/constants/billingObjectViewTypes'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import {
  ADDITIONAL_INTEGRATION_CATEGORIES,
  ADDITIONAL_INTEGRATION_SETTINGS_DEFAULT_VALUES,
} from './additionalIntegrationSettingsSchema'
import { AdditionalIntegrationSettingsSection } from './AdditionalIntegrationSettingsSection'

interface AdditionalIntegrationSettingsDrawerContentExtraProps {
  customerId: string
  viewType: ViewTypeEnum
  parentConnections: ParentConnections | null
}

const contentDefaultProps: AdditionalIntegrationSettingsDrawerContentExtraProps = {
  customerId: '',
  viewType: ViewTypeEnum.WalletTopUp,
  parentConnections: null,
}

export const AdditionalIntegrationSettingsDrawerContent = withForm({
  defaultValues: ADDITIONAL_INTEGRATION_SETTINGS_DEFAULT_VALUES,
  props: contentDefaultProps,
  render: function AdditionalIntegrationSettingsDrawerContentRender({
    form,
    customerId,
    viewType,
    parentConnections,
  }) {
    const { translate } = useInternationalization()

    const values = useStore(form.store, (s) => s.values)
    const fieldMeta = useStore(form.store, (s) => s.fieldMeta)

    return (
      <CenteredPage.SectionWrapper>
        <CenteredPage.PageTitle
          title={translate('text_1789472252793twqbda38ec2')}
          description={translate(VIEW_TYPE_INTEGRATIONS_CAPTION_KEYS[viewType])}
        />

        {ADDITIONAL_INTEGRATION_CATEGORIES.map((category) => {
          const errorKey = fieldMeta[category]?.errors?.[0]?.message

          return (
            <AdditionalIntegrationSettingsSection
              key={category}
              category={category}
              customerId={customerId}
              viewType={viewType}
              parentConnections={parentConnections}
              value={values[category]}
              onChange={(value) => form.setFieldValue(category, value)}
              error={errorKey ? translate(errorKey) : undefined}
            />
          )
        })}
      </CenteredPage.SectionWrapper>
    )
  },
})
