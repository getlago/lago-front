import { useState } from 'react'

import { Button } from '~/components/designSystem/Button'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withFieldGroup } from '~/hooks/forms/useAppform'

type OptionalDescriptionFieldValues = {
  description: string
}

type OptionalDescriptionFieldProps = {
  label?: string
  inputDataTest?: string
  removeDataTest?: string
  showDataTest?: string
}

const defaultValues: OptionalDescriptionFieldValues = {
  description: '',
}

const defaultProps: OptionalDescriptionFieldProps = {}

const OptionalDescriptionField = withFieldGroup({
  defaultValues,
  props: defaultProps,
  render: function Render({ group, label, inputDataTest, removeDataTest, showDataTest }) {
    const { translate } = useInternationalization()
    const [shouldDisplayDescription, setShouldDisplayDescription] = useState(
      () => !!group.state.values.description,
    )

    const handleHideDescription = (): void => {
      // Skip the write when already empty: setFieldValue marks the field dirty even on
      // a no-op, which would arm the discard-changes prompt.
      if (group.state.values.description) {
        group.setFieldValue('description', '')
      }
      setShouldDisplayDescription(false)
    }

    if (!shouldDisplayDescription) {
      return (
        <Button
          fitContent
          startIcon="plus"
          variant="inline"
          onClick={() => setShouldDisplayDescription(true)}
          data-test={showDataTest}
        >
          {translate('text_642d5eb2783a2ad10d670324')}
        </Button>
      )
    }

    return (
      <div className="flex items-center">
        <group.AppField name="description">
          {(field) => (
            <field.TextInputField
              multiline
              className="mr-3 flex-1"
              label={label ?? translate('text_629728388c4d2300e2d380f1')}
              placeholder={translate('text_1750257831368ae3rtaclhjy')}
              rows="3"
              data-test={inputDataTest}
            />
          )}
        </group.AppField>
        <Tooltip
          className="mt-6"
          placement="top-end"
          title={translate('text_63aa085d28b8510cd46443ff')}
        >
          <Button
            icon="trash"
            variant="quaternary"
            onClick={handleHideDescription}
            data-test={removeDataTest}
          />
        </Tooltip>
      </div>
    )
  },
})

export default OptionalDescriptionField
