import { useState } from 'react'

import { Button } from '~/components/designSystem/Button'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { Typography } from '~/components/designSystem/Typography'
import { CreateMoreResetBoundary } from '~/components/drawers/createMore/CreateMoreResetBoundary'
import { CreateMoreResetSignal } from '~/components/drawers/createMore/useCreateMore'
import NameAndCodeGroup from '~/components/form/NameAndCodeGroup/NameAndCodeGroup'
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
    const [shouldDisplayDescription, setShouldDisplayDescription] = useState(
      () => !!form.state.values.description,
    )

    const handleHideDescription = (): void => {
      // Skip the write when already empty: setFieldValue marks the field dirty even on
      // a no-op, which would arm the discard-changes prompt.
      if (form.state.values.description) {
        form.setFieldValue('description', '')
      }
      setShouldDisplayDescription(false)
    }

    return (
      <>
        <div className="flex flex-col gap-2">
          <Typography variant="headline" color="grey700">
            {translate(isEdit ? 'text_1796409226840xs8zn0l7ce3' : 'text_1752693359315fi592i0bpyz')}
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

            {shouldDisplayDescription && (
              <div className="flex items-center">
                <form.AppField name="description">
                  {(field) => (
                    <field.TextInputField
                      multiline
                      className="mr-3 flex-1"
                      label={translate('text_629728388c4d2300e2d380f1')}
                      placeholder={translate('text_1750257831368ae3rtaclhjy')}
                      rows="3"
                    />
                  )}
                </form.AppField>
                <Tooltip
                  className="mt-6"
                  placement="top-end"
                  title={translate('text_63aa085d28b8510cd46443ff')}
                >
                  <Button
                    icon="trash"
                    variant="quaternary"
                    onClick={handleHideDescription}
                    data-test={FEATURE_DRAWER_REMOVE_DESCRIPTION_TEST_ID}
                  />
                </Tooltip>
              </div>
            )}
            {!shouldDisplayDescription && (
              <Button
                fitContent
                startIcon="plus"
                variant="inline"
                onClick={() => setShouldDisplayDescription(true)}
                data-test={FEATURE_DRAWER_SHOW_DESCRIPTION_TEST_ID}
              >
                {translate('text_642d5eb2783a2ad10d670324')}
              </Button>
            )}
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
