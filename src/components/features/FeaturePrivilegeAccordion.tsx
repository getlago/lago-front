import { gql } from '@apollo/client'
import { useStore } from '@tanstack/react-form'
import { useMemo } from 'react'

import { Accordion } from '~/components/designSystem/Accordion'
import { Button } from '~/components/designSystem/Button'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { Typography } from '~/components/designSystem/Typography'
import { PrivilegeValueTypeGroup } from '~/components/features/PrivilegeValueTypeGroup'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'
import { emptyFeatureDefaultValues } from '~/pages/features/featureForm/validationSchema'

gql`
  fragment FeaturePrivilegeAccordion on PrivilegeObject {
    id
    code
    name
    valueType
    config {
      selectOptions
    }
  }
`

export const FEATURE_PRIVILEGE_NAME_INPUT_TEST_ID = 'feature-privilege-name-input'
export const FEATURE_PRIVILEGE_CODE_INPUT_TEST_ID = 'feature-privilege-code-input'
export const FEATURE_PRIVILEGE_DELETE_BUTTON_TEST_ID = 'feature-privilege-delete-button'

type FeaturePrivilegeAccordionProps = {
  id: string
  isEdition: boolean
  privilegeIndex: number
  initialSelectOptions: Array<string>
}

const defaultProps: FeaturePrivilegeAccordionProps = {
  id: '',
  isEdition: false,
  privilegeIndex: 0,
  initialSelectOptions: [],
}

export const FeaturePrivilegeAccordion = withForm({
  defaultValues: emptyFeatureDefaultValues,
  props: defaultProps,
  render: function Render({ form, id, isEdition, privilegeIndex, initialSelectOptions }) {
    const { translate } = useInternationalization()

    const privilege = useStore(form.store, (state) => state.values.privileges[privilegeIndex])

    const isPersisted = isEdition && !!privilege?.id

    const privilegeName = useMemo(() => {
      if (privilege?.name) return privilege.name
      if (privilege?.id) return '-'
      return translate('text_1752695518075tkwsxrwmwxh', {
        index: privilegeIndex + 1,
      })
    }, [privilege?.name, privilege?.id, privilegeIndex, translate])

    return (
      <Accordion
        id={id}
        initiallyOpen={!privilege?.code}
        // Keep the fields mounted while collapsed: `FieldApi`'s unmount cleanup resets
        // the field meta, which would drop the server duplicate-code error set on a
        // collapsed privilege.
        transitionProps={{ unmountOnExit: false }}
        summary={
          <div className="flex w-full items-center justify-between gap-3 overflow-hidden">
            <div className="flex flex-col">
              <Typography variant="bodyHl" color="grey700">
                {privilegeName}
              </Typography>
              <Typography variant="caption" color="grey600">
                {privilege?.code ||
                  translate('text_1752697009139hdybjlkx3w6', {
                    index: privilegeIndex + 1,
                  })}
              </Typography>
            </div>

            <Tooltip placement="top-end" title={translate('text_63aa085d28b8510cd46443ff')}>
              <Button
                icon="trash"
                variant="quaternary"
                data-test={FEATURE_PRIVILEGE_DELETE_BUTTON_TEST_ID}
                onClick={(e) => {
                  e.stopPropagation()

                  form.removeFieldValue('privileges', privilegeIndex)
                }}
              />
            </Tooltip>
          </div>
        }
      >
        <div className="flex flex-col gap-6">
          <div className="flex gap-6">
            <form.AppField name={`privileges[${privilegeIndex}].name`}>
              {(field) => (
                <field.TextInputField
                  className="flex-1"
                  data-test={FEATURE_PRIVILEGE_NAME_INPUT_TEST_ID}
                  label={translate('text_1753122279978r7koj4iy2vy')}
                  placeholder={translate('text_645bb193927b375079d28ace')}
                />
              )}
            </form.AppField>
            <form.AppField name={`privileges[${privilegeIndex}].code`}>
              {(field) => (
                <field.TextInputField
                  className="flex-1"
                  beforeChangeFormatter="code"
                  data-test={FEATURE_PRIVILEGE_CODE_INPUT_TEST_ID}
                  disabled={isPersisted}
                  label={translate('text_1752845254936jdsefrsvmam')}
                  placeholder={translate('text_645bb193927b375079d28b02')}
                />
              )}
            </form.AppField>
          </div>

          <PrivilegeValueTypeGroup
            key={privilegeIndex}
            form={form}
            fields={{
              valueType: `privileges[${privilegeIndex}].valueType`,
              selectOptions: `privileges[${privilegeIndex}].config.selectOptions`,
            }}
            disableValueType={isPersisted}
            lockedSelectOptions={isPersisted ? initialSelectOptions : []}
          />
        </div>
      </Accordion>
    )
  },
})
