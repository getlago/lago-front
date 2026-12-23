import { BasicComboBoxData, ComboBox } from '~/components/form/ComboBox'
import { useFieldContext } from '~/hooks/forms/formContext'
import { useFieldError } from '~/hooks/forms/useFieldError'

import { MultipleComboBox } from './MultipleComboBox'

type MultipleComboBoxCodesFieldProps = {
  data: BasicComboBoxData[]
  dataTest: string
  disabled: boolean
  placeholder: string
  emptyText?: string
  isSingle?: boolean
  containerClassName?: string
}

const MultipleComboBoxCodesField = ({
  data,
  dataTest,
  disabled,
  placeholder,
  emptyText,
  isSingle = false,
  containerClassName,
}: MultipleComboBoxCodesFieldProps): JSX.Element => {
  const field = useFieldContext<string[]>()
  const error = useFieldError({ translateErrors: true })
  const codes = field.state.value

  if (isSingle) {
    return (
      <ComboBox
        data-test={dataTest}
        containerClassName={containerClassName}
        name={field.name}
        disabled={disabled}
        placeholder={placeholder}
        emptyText={emptyText}
        data={data}
        value={codes[0]}
        error={error}
        onChange={(code) => field.handleChange(code ? [code] : [])}
      />
    )
  }

  return (
    <div className={containerClassName} data-test={dataTest}>
      <MultipleComboBox
        name={field.name}
        disabled={disabled}
        placeholder={placeholder}
        emptyText={emptyText}
        data={data}
        value={codes.map((code) => data.find(({ value }) => value === code) ?? { value: code })}
        error={error}
        onChange={(options) => field.handleChange(options.map(({ value }) => value))}
      />
    </div>
  )
}

export default MultipleComboBoxCodesField
