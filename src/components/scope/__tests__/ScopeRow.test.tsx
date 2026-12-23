import { useStore } from '@tanstack/react-form'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { ReactNode } from 'react'

import { ComboboxDataGrouped, ComboBoxProps } from '~/components/form/ComboBox/types'
import { MultipleComboBoxProps } from '~/components/form/MultipleComboBox/types'
import { useAppForm } from '~/hooks/forms/useAppform'
import { AllTheProviders } from '~/test-utils'

import { EMPTY_SCOPE_ENTRY, ScopeEntryFormValues } from '../scopeEntry'
import {
  SCOPE_ROW_ADD_FILTERS_TEST_ID,
  SCOPE_ROW_ALL_FILTERS_TEST_ID,
  SCOPE_ROW_EMPTY_VALUE_TEST_ID,
  SCOPE_ROW_ERROR_TEST_ID,
  SCOPE_ROW_FEE_TYPES_TEST_ID,
  SCOPE_ROW_FILTER_TEST_ID,
  SCOPE_ROW_PRODUCT_TEST_ID,
  SCOPE_ROW_REMOVE_FILTER_TEST_ID,
  SCOPE_ROW_REMOVE_TEST_ID,
  SCOPE_ROW_TYPE_TEST_ID,
  ScopeRow,
  ScopeTypeOption,
} from '../ScopeRow'

jest.mock('~/components/form/ComboBox/ComboBox', () => ({
  ComboBox: ({ data, disabled, value, onChange, 'data-test': dataTest }: ComboBoxProps) => (
    <select
      data-test={dataTest}
      disabled={disabled}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="" />
      {data?.map(({ value: optionValue, label, disabled: optionDisabled }) => (
        <option key={optionValue} value={optionValue} disabled={optionDisabled}>
          {label}
        </option>
      ))}
    </select>
  ),
}))

jest.mock('~/components/form/MultipleComboBox/MultipleComboBox', () => ({
  MultipleComboBox: ({ data, disabled, value, onChange }: MultipleComboBoxProps) => (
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
  ),
}))

const TYPE_OPTIONS: ScopeTypeOption[] = [
  { value: 'a', label: 'Type A' },
  { value: 'b', label: 'Type B' },
]

const PRODUCTS: { data: ComboboxDataGrouped[]; renderGroupHeader: Record<string, ReactNode> } = {
  data: [
    { value: 'P1', label: 'Product 1', group: 'g' },
    { value: 'P2', label: 'Product 2', group: 'g' },
  ],
  renderGroupHeader: {},
}

const FILTERS: Record<string, Array<{ value: string; label: string }>> = {
  P1: [
    { value: 'F1', label: 'Filter 1' },
    { value: 'F2', label: 'Filter 2' },
  ],
}

const FEE_TYPE = {
  scopeType: 'fee',
  options: [
    { value: 'fixed', label: 'Fixed' },
    { value: 'metered', label: 'Metered' },
  ],
}

const TYPED_ENTRY: ScopeEntryFormValues = { ...EMPTY_SCOPE_ENTRY, type: 'a' }

let latestValue: ScopeEntryFormValues | undefined

type HostProps = {
  initial?: ScopeEntryFormValues
  typeOptions?: ScopeTypeOption[]
  products?: typeof PRODUCTS
  disabled?: boolean
  errorMessage?: string
  lockedWithProductFilters?: boolean
  maxFilterCount?: number
  feeType?: typeof FEE_TYPE
  onRemove?: () => void
}

const Host = ({ initial = TYPED_ENTRY, ...props }: HostProps): JSX.Element => {
  const form = useAppForm({ defaultValues: { scope: initial } })
  const value = useStore(form.store, (state) => state.values.scope)

  latestValue = value

  return (
    <ScopeRow
      form={form}
      fields="scope"
      label="Include"
      typeOptions={TYPE_OPTIONS}
      products={PRODUCTS}
      getFilters={(productCode: string) => FILTERS[productCode] ?? []}
      disabled={false}
      maxFilterCount={1}
      {...props}
    />
  )
}

const renderRow = async (props: HostProps = {}): Promise<void> => {
  await act(async () => {
    render(
      <AllTheProviders>
        <Host {...props} />
      </AllTheProviders>,
    )
  })
}

const getSelect = (testId: string): HTMLSelectElement =>
  screen.getByTestId(testId) as HTMLSelectElement

const getCheckbox = (): HTMLInputElement =>
  within(screen.getByTestId(SCOPE_ROW_ALL_FILTERS_TEST_ID)).getByRole('checkbox')

const selectMany = async (testId: string, values: string[]): Promise<void> => {
  const select = within(screen.getByTestId(testId)).getByRole('listbox') as HTMLSelectElement

  Array.from(select.options).forEach((option) => {
    option.selected = values.includes(option.value)
  })

  await act(async () => {
    fireEvent.change(select)
  })
}

const change = async (testId: string, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(getSelect(testId), { target: { value } })
  })
}

const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element)
  })
}

describe('ScopeRow', () => {
  beforeEach(() => {
    latestValue = undefined
  })

  describe('GIVEN the type options', () => {
    describe('WHEN a single option is available', () => {
      it('THEN should prefill it and disable the type select', async () => {
        await renderRow({
          initial: EMPTY_SCOPE_ENTRY,
          typeOptions: [{ value: 'a', label: 'Type A' }],
        })

        expect(latestValue?.type).toBe('a')
        expect(getSelect(SCOPE_ROW_TYPE_TEST_ID)).toBeDisabled()
      })
    })

    describe('WHEN several options are available', () => {
      it('THEN should leave the type empty and enabled', async () => {
        await renderRow({ initial: EMPTY_SCOPE_ENTRY })

        expect(latestValue?.type).toBe('')
        expect(getSelect(SCOPE_ROW_TYPE_TEST_ID)).not.toBeDisabled()
      })
    })

    describe('WHEN every option but one is disabled', () => {
      it('THEN should prefill the available one and disable the type select', async () => {
        await renderRow({
          initial: EMPTY_SCOPE_ENTRY,
          typeOptions: [
            { value: 'a', label: 'Type A' },
            { value: 'b', label: 'Type B', disabled: true },
          ],
        })

        expect(latestValue?.type).toBe('a')
        expect(getSelect(SCOPE_ROW_TYPE_TEST_ID)).toBeDisabled()
      })
    })

    describe('WHEN the type changes', () => {
      it('THEN should reset the rest of the row', async () => {
        await renderRow({
          initial: {
            type: 'a',
            productCode: 'P1',
            productFilterCodes: [],
            feeTypes: [],
            withProductFilters: true,
          },
        })

        await change(SCOPE_ROW_TYPE_TEST_ID, 'b')

        expect(latestValue).toEqual({
          type: 'b',
          productCode: '',
          productFilterCodes: [],
          feeTypes: [],
          withProductFilters: false,
        })
      })
    })
  })

  describe('GIVEN the product options', () => {
    describe('WHEN a single product is available', () => {
      it('THEN should leave the product select empty and enabled', async () => {
        await renderRow({
          products: {
            data: [
              { value: 'P1', label: 'Product 1', group: 'g' },
              { value: 'P2', label: 'Product 2', group: 'g', disabled: true },
            ],
            renderGroupHeader: {},
          },
        })

        expect(latestValue?.productCode).toBe('')
        expect(getSelect(SCOPE_ROW_PRODUCT_TEST_ID)).not.toBeDisabled()
      })
    })
  })

  describe('GIVEN no filter was added', () => {
    describe('WHEN the row renders', () => {
      it('THEN should show the checkbox line and no filter select', async () => {
        await renderRow()

        expect(screen.getByTestId(SCOPE_ROW_ALL_FILTERS_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_FILTER_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN checking "all filters"', () => {
      it('THEN should store it and disable "add filters"', async () => {
        await renderRow({ initial: { ...EMPTY_SCOPE_ENTRY, type: 'a', productCode: 'P1' } })

        await click(getCheckbox())

        expect(latestValue?.withProductFilters).toBe(true)
        expect(screen.getByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID)).toBeDisabled()
      })
    })
  })

  describe('GIVEN "add filters" is clicked', () => {
    describe('WHEN picking a filter', () => {
      it('THEN should replace the checkbox line with the filter select and store the filter', async () => {
        await renderRow({ initial: { ...EMPTY_SCOPE_ENTRY, type: 'a', productCode: 'P1' } })

        await click(screen.getByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID))

        expect(screen.getByTestId(SCOPE_ROW_FILTER_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_ALL_FILTERS_TEST_ID)).not.toBeInTheDocument()

        await change(SCOPE_ROW_FILTER_TEST_ID, 'F1')

        expect(latestValue).toEqual(
          expect.objectContaining({ productFilterCodes: ['F1'], withProductFilters: false }),
        )
      })
    })

    describe('WHEN no filter is picked yet', () => {
      it('THEN should mark the filter as added in the form value', async () => {
        await renderRow({ initial: { ...EMPTY_SCOPE_ENTRY, type: 'a', productCode: 'P1' } })
        await click(screen.getByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID))

        expect(latestValue?.isFilterAdded).toBe(true)
        expect(latestValue?.productFilterCodes).toEqual([])
      })

      it('THEN should unmark it once the filter line is removed', async () => {
        await renderRow({ initial: { ...EMPTY_SCOPE_ENTRY, type: 'a', productCode: 'P1' } })
        await click(screen.getByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID))
        await click(screen.getByTestId(SCOPE_ROW_REMOVE_FILTER_TEST_ID))

        expect(latestValue?.isFilterAdded).toBe(false)
        expect(screen.getByTestId(SCOPE_ROW_ALL_FILTERS_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN removing the filter', () => {
      it('THEN should clear it and restore the checkbox line', async () => {
        await renderRow({
          initial: {
            type: 'a',
            productCode: 'P1',
            productFilterCodes: ['F1'],
            feeTypes: [],
            withProductFilters: false,
          },
        })

        await click(screen.getByTestId(SCOPE_ROW_REMOVE_FILTER_TEST_ID))

        expect(latestValue?.productFilterCodes).toEqual([])
        expect(screen.queryByTestId(SCOPE_ROW_FILTER_TEST_ID)).not.toBeInTheDocument()
        expect(screen.getByTestId(SCOPE_ROW_ALL_FILTERS_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the product changes', () => {
      it('THEN should clear the filter', async () => {
        await renderRow({
          initial: {
            type: 'a',
            productCode: 'P1',
            productFilterCodes: ['F1'],
            feeTypes: [],
            withProductFilters: false,
          },
        })

        await change(SCOPE_ROW_PRODUCT_TEST_ID, 'P2')

        expect(latestValue).toEqual(
          expect.objectContaining({ productCode: 'P2', productFilterCodes: [] }),
        )
        expect(screen.queryByTestId(SCOPE_ROW_FILTER_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN no product is picked', () => {
      it('THEN should list no filter', async () => {
        await renderRow()

        await click(screen.getByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID))

        expect(getSelect(SCOPE_ROW_FILTER_TEST_ID).options).toHaveLength(1)
      })
    })
  })

  describe('GIVEN the "all filters" state is locked', () => {
    it.each([
      [true, true],
      [false, false],
    ])(
      'WHEN locked to %s THEN should store it and disable the checkbox',
      async (locked, expected) => {
        await renderRow({
          initial: {
            type: 'a',
            productCode: 'P1',
            productFilterCodes: [],
            feeTypes: [],
            withProductFilters: !locked,
          },
          lockedWithProductFilters: locked,
        })

        expect(latestValue?.withProductFilters).toBe(expected)
        expect(getCheckbox()).toBeDisabled()
      },
    )

    describe('WHEN locked on and "add filters" is clicked', () => {
      it('THEN should allow a filter and turn the checkbox state off', async () => {
        await renderRow({
          initial: {
            type: 'a',
            productCode: 'P1',
            productFilterCodes: [],
            feeTypes: [],
            withProductFilters: true,
          },
          lockedWithProductFilters: true,
        })

        expect(screen.getByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID)).not.toBeDisabled()

        await click(screen.getByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID))

        expect(latestValue?.withProductFilters).toBe(false)
        expect(screen.getByTestId(SCOPE_ROW_FILTER_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the row options', () => {
    describe('WHEN an error message is given', () => {
      it('THEN should render it in the row', async () => {
        await renderRow({ errorMessage: 'Something is missing' })

        expect(screen.getByTestId(SCOPE_ROW_ERROR_TEST_ID)).toHaveTextContent(
          'Something is missing',
        )
      })
    })

    describe('WHEN onRemove is given', () => {
      it('THEN should call it from the trash button', async () => {
        const onRemove = jest.fn()

        await renderRow({ onRemove })
        await click(screen.getByTestId(SCOPE_ROW_REMOVE_TEST_ID))

        expect(onRemove).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN onRemove is not given', () => {
      it('THEN should render no trash button', async () => {
        await renderRow()

        expect(screen.queryByTestId(SCOPE_ROW_REMOVE_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the row is disabled', () => {
      it('THEN should disable every control and hide the row actions', async () => {
        await renderRow({
          disabled: true,
          onRemove: jest.fn(),
          initial: {
            type: 'a',
            productCode: 'P1',
            productFilterCodes: [],
            feeTypes: [],
            withProductFilters: true,
          },
        })

        expect(getSelect(SCOPE_ROW_TYPE_TEST_ID)).toBeDisabled()
        expect(getSelect(SCOPE_ROW_PRODUCT_TEST_ID)).toBeDisabled()
        expect(getCheckbox()).toBeDisabled()
        expect(screen.queryByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_REMOVE_TEST_ID)).not.toBeInTheDocument()
      })

      it('THEN should show a saved filter disabled, without its trash', async () => {
        await renderRow({
          disabled: true,
          initial: {
            type: 'a',
            productCode: 'P1',
            productFilterCodes: ['F1'],
            feeTypes: [],
            withProductFilters: false,
          },
        })

        expect(getSelect(SCOPE_ROW_FILTER_TEST_ID)).toBeDisabled()
        expect(screen.queryByTestId(SCOPE_ROW_REMOVE_FILTER_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN no type is picked among several options', () => {
    describe('WHEN the row renders', () => {
      it('THEN should show the empty value slot and no product nor filter line', async () => {
        await renderRow({ initial: EMPTY_SCOPE_ENTRY, feeType: FEE_TYPE })

        expect(screen.getByTestId(SCOPE_ROW_EMPTY_VALUE_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_PRODUCT_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_ALL_FILTERS_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the fee type row', () => {
    const FEE_TYPE_OPTIONS: ScopeTypeOption[] = [
      { value: 'fee', label: 'Fee type' },
      { value: 'a', label: 'Product' },
    ]

    describe('WHEN the fee type is picked', () => {
      it('THEN should show the fee types select instead of the product line', async () => {
        await renderRow({ typeOptions: FEE_TYPE_OPTIONS, feeType: FEE_TYPE })

        await change(SCOPE_ROW_TYPE_TEST_ID, 'fee')

        expect(screen.getByTestId(SCOPE_ROW_FEE_TYPES_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_PRODUCT_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_ALL_FILTERS_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_ADD_FILTERS_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN picking fee types', () => {
      it('THEN should store their codes', async () => {
        await renderRow({
          typeOptions: FEE_TYPE_OPTIONS,
          feeType: FEE_TYPE,
          initial: { ...EMPTY_SCOPE_ENTRY, type: 'fee' },
        })

        await selectMany(SCOPE_ROW_FEE_TYPES_TEST_ID, ['fixed', 'metered'])

        expect(latestValue?.feeTypes).toEqual(['fixed', 'metered'])
      })
    })

    describe('WHEN the type changes away from fee type', () => {
      it('THEN should reset the fee types', async () => {
        await renderRow({
          typeOptions: FEE_TYPE_OPTIONS,
          feeType: FEE_TYPE,
          initial: { ...EMPTY_SCOPE_ENTRY, type: 'fee', feeTypes: ['fixed'] },
        })

        await change(SCOPE_ROW_TYPE_TEST_ID, 'a')

        expect(latestValue?.feeTypes).toEqual([])
        expect(screen.getByTestId(SCOPE_ROW_PRODUCT_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the filter count is not limited', () => {
    describe('WHEN picking several filters', () => {
      it('THEN should store every filter code', async () => {
        await renderRow({
          maxFilterCount: undefined,
          initial: { ...TYPED_ENTRY, productCode: 'P1', isFilterAdded: true },
        })

        await selectMany(SCOPE_ROW_FILTER_TEST_ID, ['F1', 'F2'])

        expect(latestValue?.productFilterCodes).toEqual(['F1', 'F2'])
      })
    })
  })

  describe('GIVEN the filter count is limited to one', () => {
    describe('WHEN picking a filter', () => {
      it('THEN should use the single select and store a one-code list', async () => {
        await renderRow({ initial: { ...TYPED_ENTRY, productCode: 'P1', isFilterAdded: true } })

        await change(SCOPE_ROW_FILTER_TEST_ID, 'F2')

        expect(getSelect(SCOPE_ROW_FILTER_TEST_ID).multiple).toBe(false)
        expect(latestValue?.productFilterCodes).toEqual(['F2'])
      })
    })
  })
})
