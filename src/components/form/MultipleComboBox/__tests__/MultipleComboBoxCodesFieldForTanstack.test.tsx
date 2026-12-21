import { useStore } from '@tanstack/react-form'
import { act, fireEvent, render, screen, within } from '@testing-library/react'

import { ComboBoxProps } from '~/components/form/ComboBox/types'
import { MultipleComboBoxProps } from '~/components/form/MultipleComboBox/types'
import { useAppForm } from '~/hooks/forms/useAppform'
import { AllTheProviders } from '~/test-utils'

const FIELD_TEST_ID = 'codes-field'
const CHIP_TEST_ID = 'codes-field-chip'
const ERROR_TEST_ID = 'codes-field-error'

jest.mock('~/components/form/ComboBox/ComboBox', () => ({
  ComboBox: ({ data, disabled, value, error, onChange, 'data-test': dataTest }: ComboBoxProps) => (
    <div data-test={dataTest}>
      <select
        disabled={disabled}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" />
        {data?.map(({ value: optionValue, label }) => (
          <option key={optionValue} value={optionValue}>
            {label}
          </option>
        ))}
      </select>
      {!!error && <span data-test="codes-field-error">{error}</span>}
    </div>
  ),
}))

jest.mock('~/components/form/MultipleComboBox/MultipleComboBox', () => ({
  MultipleComboBox: ({ data, disabled, value, error, onChange }: MultipleComboBoxProps) => (
    <div>
      {(value ?? []).map((option) => (
        <span key={option.value} data-test="codes-field-chip">
          {option.label ?? option.value}
        </span>
      ))}
      <select
        multiple
        disabled={disabled}
        value={(value ?? []).map(({ value: selectedValue }) => selectedValue)}
        onChange={(event) =>
          onChange(
            Array.from(event.target.selectedOptions).map(({ value: code }) => ({ value: code })),
          )
        }
      >
        {data?.map(({ value: optionValue, label }) => (
          <option key={optionValue} value={optionValue}>
            {label}
          </option>
        ))}
      </select>
      {!!error && <span data-test="codes-field-error">{error}</span>}
    </div>
  ),
}))

const OPTIONS = [
  { value: 'F1', label: 'Filter 1' },
  { value: 'F2', label: 'Filter 2' },
]

let latestCodes: string[] | undefined

type HostProps = {
  initial?: string[]
  isSingle?: boolean
  disabled?: boolean
  error?: string
}

const Host = ({ initial = [], isSingle, disabled = false, error }: HostProps): JSX.Element => {
  const form = useAppForm({ defaultValues: { codes: initial } })

  latestCodes = useStore(form.store, (state) => state.values.codes)

  return (
    <form.AppField
      name="codes"
      validators={error ? { onMount: () => ({ message: error }) } : undefined}
    >
      {(field) => (
        <field.MultipleComboBoxCodesField
          isSingle={isSingle}
          dataTest={FIELD_TEST_ID}
          disabled={disabled}
          placeholder="Pick"
          data={OPTIONS}
        />
      )}
    </form.AppField>
  )
}

const renderField = async (props: HostProps = {}): Promise<void> => {
  await act(async () => {
    render(
      <AllTheProviders>
        <Host {...props} />
      </AllTheProviders>,
    )
  })
}

const getSelect = (): HTMLSelectElement =>
  within(screen.getByTestId(FIELD_TEST_ID)).getByRole(
    screen.queryByRole('listbox') ? 'listbox' : 'combobox',
  ) as HTMLSelectElement

const selectCodes = async (codes: string[]): Promise<void> => {
  const select = getSelect()

  Array.from(select.options).forEach((option) => {
    option.selected = codes.includes(option.value)
  })

  await act(async () => {
    fireEvent.change(select, select.multiple ? undefined : { target: { value: codes[0] ?? '' } })
  })
}

describe('MultipleComboBoxCodesField', () => {
  beforeEach(() => {
    latestCodes = undefined
  })

  describe('GIVEN the single mode', () => {
    describe('WHEN picking an option', () => {
      it('THEN should store a one-code list', async () => {
        await renderField({ isSingle: true })

        await selectCodes(['F2'])

        expect(latestCodes).toEqual(['F2'])
      })
    })

    describe('WHEN clearing the picked option', () => {
      it('THEN should store an empty list, never an undefined entry', async () => {
        await renderField({ isSingle: true, initial: ['F1'] })

        await selectCodes([])

        expect(latestCodes).toEqual([])
      })
    })

    describe('WHEN a code is saved', () => {
      it('THEN should show it as the selected value', async () => {
        await renderField({ isSingle: true, initial: ['F1'] })

        expect(getSelect().value).toBe('F1')
      })
    })
  })

  describe('GIVEN the multiple mode', () => {
    describe('WHEN picking several options', () => {
      it('THEN should store their codes', async () => {
        await renderField()

        await selectCodes(['F1', 'F2'])

        expect(latestCodes).toEqual(['F1', 'F2'])
      })
    })

    describe('WHEN codes are saved', () => {
      it('THEN should show their option labels', async () => {
        await renderField({ initial: ['F2'] })

        expect(screen.getByTestId(CHIP_TEST_ID)).toHaveTextContent('Filter 2')
      })

      it('THEN should keep a code with no matching option visible as the code', async () => {
        await renderField({ initial: ['GONE'] })

        expect(screen.getByTestId(CHIP_TEST_ID)).toHaveTextContent('GONE')
      })
    })
  })

  describe('GIVEN the field options', () => {
    it.each([
      ['single', true],
      ['multiple', false],
    ])('WHEN the %s field has an error THEN should render it', async (_, isSingle) => {
      await renderField({ isSingle, error: 'Value is missing' })

      expect(screen.getByTestId(ERROR_TEST_ID)).toHaveTextContent('Value is missing')
    })

    it.each([
      ['single', true],
      ['multiple', false],
    ])('WHEN the %s field is disabled THEN should disable the input', async (_, isSingle) => {
      await renderField({ isSingle, disabled: true })

      expect(getSelect()).toBeDisabled()
    })
  })
})
