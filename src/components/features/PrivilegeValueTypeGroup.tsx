import { useStore } from '@tanstack/react-form'
import { useEffect, useId, useMemo, useState } from 'react'

import { Button } from '~/components/designSystem/Button'
import { Chip } from '~/components/designSystem/Chip'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { Typography } from '~/components/designSystem/Typography'
import { MultipleComboBox } from '~/components/form'
import {
  getPrivilegeValueTypeTranslationKey,
  MUI_INPUT_BASE_ROOT_CLASSNAME,
  SEARCH_PRIVILEGE_SELECT_OPTIONS_INPUT_CLASSNAME,
} from '~/core/constants/form'
import { scrollToAndClickElement } from '~/core/utils/domUtils'
import { PrivilegeValueTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withFieldGroup } from '~/hooks/forms/useAppform'
import { tw } from '~/styles/utils'

export const PRIVILEGE_ADD_OPTION_BUTTON_TEST_ID = 'feature-privilege-add-option-button'
export const PRIVILEGE_HIDE_OPTIONS_BUTTON_TEST_ID = 'feature-privilege-hide-options-button'

const PRIVILEGE_VALUE_TYPES = [
  PrivilegeValueTypeEnum.Boolean,
  PrivilegeValueTypeEnum.Integer,
  PrivilegeValueTypeEnum.String,
  PrivilegeValueTypeEnum.Select,
]

type PrivilegeValueTypeGroupValues = {
  valueType: PrivilegeValueTypeEnum
  selectOptions?: Array<string>
}

type PrivilegeValueTypeGroupProps = {
  disableValueType?: boolean
  lockedSelectOptions?: Array<string>
}

const defaultValues: PrivilegeValueTypeGroupValues = {
  valueType: PrivilegeValueTypeEnum.Boolean,
  selectOptions: undefined,
}

const defaultProps: PrivilegeValueTypeGroupProps = {
  disableValueType: false,
  lockedSelectOptions: [],
}

export const PrivilegeValueTypeGroup = withFieldGroup({
  defaultValues,
  props: defaultProps,
  render: function Render({ group, disableValueType, lockedSelectOptions = [] }) {
    const componentId = useId()
    const { translate } = useInternationalization()

    const valueType = useStore(group.store, (state) => state.values.valueType)
    const selectOptions = useStore(group.store, (state) => state.values.selectOptions)

    const [showSelectOptionsInput, setShowSelectOptionsInput] = useState(false)

    const selectOptionsFormFieldName = group.getFormFieldName('selectOptions')

    // Validator errors sit directly on `errorMap.onDynamic`, keyed by field path
    const hasSelectOptionsError = useStore(group.form.store, (state) => {
      const dynamicErrors =
        (state.errorMap as { onDynamic?: Record<string, unknown> })?.onDynamic ?? {}

      return !!dynamicErrors[selectOptionsFormFieldName]
    })

    // The combobox is the only thing rendering that error, so hiding it while empty
    // would block the submit with nothing on screen. Bring it back instead.
    useEffect(() => {
      if (hasSelectOptionsError) setShowSelectOptionsInput(true)
    }, [hasSelectOptionsError])

    const currentSearchClassName = useMemo(() => {
      // Replace all colons with dashes to make the class name valid for querySelector
      const usableComponentId = componentId.replace(/:/g, '-')

      return `${SEARCH_PRIVILEGE_SELECT_OPTIONS_INPUT_CLASSNAME}-${usableComponentId}`
    }, [componentId])

    const valueTypeOptions = PRIVILEGE_VALUE_TYPES.map((type) => ({
      label: translate(getPrivilegeValueTypeTranslationKey[type]),
      value: type,
    }))

    return (
      <>
        <group.AppField
          name="valueType"
          listeners={{
            onChange: ({ value }) => {
              if (value !== PrivilegeValueTypeEnum.Select) return

              setShowSelectOptionsInput(true)

              setTimeout(() => {
                const element = document.querySelector(
                  `.${currentSearchClassName} .${MUI_INPUT_BASE_ROOT_CLASSNAME}`,
                ) as HTMLElement

                if (!element) return

                element.scrollBy({ top: 300, behavior: 'smooth' })
                element.click()
              }, 0)
            },
          }}
        >
          {(field) => (
            <field.ButtonSelectorField
              disabled={disableValueType}
              label={translate('text_175287350361170qk4c93fmm')}
              description={translate('text_17528462240740oes60zeoas')}
              options={valueTypeOptions}
            />
          )}
        </group.AppField>

        {valueType === PrivilegeValueTypeEnum.Select && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <Typography variant="captionHl" color="grey700">
                {translate('text_1752862804124q8fjgwp3ep9')}
              </Typography>
              <Typography variant="caption" color="grey600">
                {translate('text_1752862804124sm9d1gl8aha')}
              </Typography>
            </div>

            {!!selectOptions?.length && (
              <div className="flex flex-wrap gap-2">
                {selectOptions.map((selectOption, selectOptionIndex) => (
                  <Chip
                    key={`${componentId}-option-${selectOptionIndex}`}
                    label={selectOption}
                    onDelete={
                      lockedSelectOptions.includes(selectOption)
                        ? undefined
                        : () =>
                            group.setFieldValue(
                              'selectOptions',
                              selectOptions.filter((_, index) => index !== selectOptionIndex),
                            )
                    }
                  />
                ))}
              </div>
            )}

            {showSelectOptionsInput ? (
              <div className="flex gap-3">
                <group.AppField name="selectOptions">
                  {(field) => {
                    // Raw combobox bound by hand: forward the field error, or a select
                    // privilege with no option blocks submit with nothing on screen.
                    const fieldError = (
                      field.state.meta.errors as Array<{ message?: string } | undefined>
                    )
                      .map((error) => error?.message)
                      .filter(Boolean)
                      .join('')

                    return (
                      <MultipleComboBox
                        freeSolo
                        hideTags
                        disableClearable
                        disableCloseOnSelect
                        className={tw('w-full', currentSearchClassName)}
                        name={field.name}
                        placeholder={translate('text_1752863499298r6x9j41ndoy')}
                        data={[]}
                        error={fieldError ? translate(fieldError) : undefined}
                        value={(field.state.value || []).map((selectOption) => ({
                          value: selectOption,
                        }))}
                        onChange={(newValue) => {
                          field.handleChange(
                            newValue?.map((item) => item.value.trim()).filter((item) => !!item) ||
                              [],
                          )
                        }}
                      />
                    )
                  }}
                </group.AppField>

                <Tooltip
                  className="mt-1"
                  placement="top-end"
                  title={translate('text_63aa085d28b8510cd46443ff')}
                >
                  <Button
                    icon="trash"
                    variant="quaternary"
                    data-test={PRIVILEGE_HIDE_OPTIONS_BUTTON_TEST_ID}
                    onClick={() => {
                      setShowSelectOptionsInput(false)
                    }}
                  />
                </Tooltip>
              </div>
            ) : (
              <Button
                fitContent
                startIcon="plus"
                variant="inline"
                data-test={PRIVILEGE_ADD_OPTION_BUTTON_TEST_ID}
                onClick={() => {
                  setShowSelectOptionsInput(true)

                  scrollToAndClickElement({
                    selector: `.${currentSearchClassName} .${MUI_INPUT_BASE_ROOT_CLASSNAME}`,
                  })
                }}
              >
                {translate('text_6661fc17337de3591e29e427')}
              </Button>
            )}
          </div>
        )}
      </>
    )
  },
})
