import { Typography } from '~/components/designSystem/Typography'
import { CreateMoreResetBoundary } from '~/components/drawers/createMore/CreateMoreResetBoundary'
import { CreateMoreResetSignal } from '~/components/drawers/createMore/useCreateMore'
import NameAndCodeGroup from '~/components/form/NameAndCodeGroup/NameAndCodeGroup'
import OptionalDescriptionField from '~/components/form/OptionalDescriptionField/OptionalDescriptionField'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import {
  FEATURE_DRAWER_CODE_TEST_ID,
  FEATURE_DRAWER_REMOVE_DESCRIPTION_TEST_ID,
  FEATURE_DRAWER_SHOW_DESCRIPTION_TEST_ID,
  FEATURE_FORM_DEFAULTS,
} from './constants'

type FeatureDrawerSectionsExtraProps = {
  isEdit: boolean
}

const featureDrawerSectionsDefaultProps: FeatureDrawerSectionsExtraProps = {
  isEdit: false,
}

// Holds the reactive description-reveal state so it resets alongside the form when the
// keyed wrapper remounts after a "create more" save.
const FeatureDrawerFormSections = withForm({
  defaultValues: FEATURE_FORM_DEFAULTS,
  props: featureDrawerSectionsDefaultProps,
  render: function FeatureDrawerFormSectionsRender({ form, isEdit }) {
    const { translate } = useInternationalization()

    return (
      <>
        <div className="flex flex-col gap-2">
          <Typography variant="headline" color="grey700">
            {translate(isEdit ? 'text_1756217474408noiuzsd087w' : 'text_1752693359315fi592i0bpyz')}
          </Typography>
          <Typography variant="body" color="grey600">
            {translate('text_1796409226840it07h9ph19h')}
          </Typography>
        </div>

        <CenteredPage.SubsectionWrapper>
          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle
              title={translate('text_1752692673070lgfy2k2bri4')}
              description={translate('text_1752692673070s4ndn9doemg')}
            />

            <NameAndCodeGroup
              form={form}
              fields={{ name: 'name', code: 'code' }}
              disableCodeInput={isEdit}
              disableAutoGenerateCode={isEdit}
              codeDataTest={FEATURE_DRAWER_CODE_TEST_ID}
              nameProps={{
                autoFocus: true,
                label: translate('text_1732286530467zstzwbegfiq'),
                placeholder: translate('text_62876e85e32e0300e1803121'),
              }}
              codeProps={{
                label: translate('text_62876e85e32e0300e1803127'),
                placeholder: translate('text_623b42ff8ee4e000ba87d0c4'),
              }}
            />

            <OptionalDescriptionField
              form={form}
              fields={{ description: 'description' }}
              removeDataTest={FEATURE_DRAWER_REMOVE_DESCRIPTION_TEST_ID}
              showDataTest={FEATURE_DRAWER_SHOW_DESCRIPTION_TEST_ID}
            />
          </CenteredPage.PageSection>
        </CenteredPage.SubsectionWrapper>
      </>
    )
  },
})

type FeatureDrawerContentExtraProps = FeatureDrawerSectionsExtraProps & {
  resetSignal?: CreateMoreResetSignal
}

const featureDrawerContentDefaultProps: FeatureDrawerContentExtraProps = {
  ...featureDrawerSectionsDefaultProps,
  resetSignal: undefined,
}

// `children` is captured once at open(), so reactive state lives here, not in the hook;
// the reset signal remounts it (fresh fields + reveal state) after a "create more" save.
export const FeatureDrawerContent = withForm({
  defaultValues: FEATURE_FORM_DEFAULTS,
  props: featureDrawerContentDefaultProps,
  render: function FeatureDrawerContentRender({ form, isEdit, resetSignal }) {
    return (
      <CreateMoreResetBoundary resetSignal={resetSignal}>
        <FeatureDrawerFormSections form={form} isEdit={isEdit} />
      </CreateMoreResetBoundary>
    )
  },
})
