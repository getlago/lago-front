import { useStore } from '@tanstack/react-form'
import { act, fireEvent, render, screen } from '@testing-library/react'

import { PRODUCT_SCOPE_TYPE } from '~/components/contracts/drawers/contractAlert/alertScope'
import { BasicComboBoxData, ComboBoxProps } from '~/components/form/ComboBox/types'
import { MultipleComboBoxProps } from '~/components/form/MultipleComboBox/types'
import { EMPTY_SCOPE_ENTRY, ScopeEntryFormValues } from '~/components/scope/scopeEntry'
import {
  SCOPE_ROW_ERROR_TEST_ID,
  SCOPE_ROW_REMOVE_TEST_ID,
  SCOPE_ROW_TYPE_TEST_ID,
} from '~/components/scope/ScopeRow'
import { useAppForm } from '~/hooks/forms/useAppform'
import { AllTheProviders } from '~/test-utils'

import { FEE_TYPE_SCOPE_TYPE } from '../walletScope'
import {
  WALLET_SCOPE_ADD_TEST_ID,
  WALLET_SCOPE_CLEAR_ALL_TEST_ID,
  WALLET_SCOPE_LIST_TEST_ID,
  WalletScopeFields,
} from '../WalletScopeFields'

const mockComboBoxData = jest.fn()

jest.mock('~/components/form/ComboBox/ComboBox', () => ({
  ComboBox: ({ data, disabled, value, onChange, 'data-test': dataTest }: ComboBoxProps) => {
    mockComboBoxData(dataTest, data)

    return (
      <select
        data-test={dataTest}
        disabled={disabled}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" />
        {data?.map(({ value: optionValue, label, disabled: optionDisabled }) => (
          <option
            key={optionValue}
            value={optionValue}
            disabled={optionDisabled}
            data-test={`${dataTest}-${optionValue}`}
          >
            {label}
          </option>
        ))}
      </select>
    )
  },
}))

const mockMultipleComboBoxData = jest.fn()

jest.mock('~/components/form/MultipleComboBox/MultipleComboBox', () => ({
  MultipleComboBox: ({ data }: MultipleComboBoxProps) => {
    mockMultipleComboBoxData(data)

    return null
  },
}))

const FEE_ROW: ScopeEntryFormValues = {
  ...EMPTY_SCOPE_ENTRY,
  type: FEE_TYPE_SCOPE_TYPE,
  feeTypes: ['fixed'],
}
const PRODUCT_ROW: ScopeEntryFormValues = {
  ...EMPTY_SCOPE_ENTRY,
  type: 'product',
  productCode: 'P',
}

let latestScope: ScopeEntryFormValues[] | undefined

type HostProps = {
  initial?: ScopeEntryFormValues[]
  disabled?: boolean
  getRowErrorMessage?: (index: number) => string | undefined
}

const OPTIONS = {
  products: [{ id: 'id-P', code: 'P', name: 'Storage', productCategory: null }],
  filtersByProduct: { P: [{ code: 'EU', name: 'Europe' }] },
}

const Host = ({ initial = [], disabled = false, getRowErrorMessage }: HostProps): JSX.Element => {
  const form = useAppForm({ defaultValues: { scope: initial } })

  latestScope = useStore(form.store, (state) => state.values.scope)

  return (
    <WalletScopeFields
      form={form}
      fields={{ scope: 'scope' }}
      options={OPTIONS}
      disabled={disabled}
      getRowErrorMessage={getRowErrorMessage}
    />
  )
}

const renderFields = async (props: HostProps = {}): Promise<void> => {
  await act(async () => {
    render(
      <AllTheProviders>
        <Host {...props} />
      </AllTheProviders>,
    )
  })
}

const FEE_TYPE_OPTION_TEST_ID = `${SCOPE_ROW_TYPE_TEST_ID}-${FEE_TYPE_SCOPE_TYPE}`

const getLastTypeOptions = (): BasicComboBoxData[] => {
  const typeCalls: Array<[string, BasicComboBoxData[]]> = mockComboBoxData.mock.calls.filter(
    ([dataTest]) => dataTest === SCOPE_ROW_TYPE_TEST_ID,
  )

  return typeCalls[typeCalls.length - 1]?.[1] ?? []
}

const click = async (testId: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByTestId(testId))
  })
}

describe('WalletScopeFields', () => {
  beforeEach(() => {
    latestScope = undefined
    mockComboBoxData.mockClear()
  })

  describe('GIVEN an empty scope', () => {
    describe('WHEN it renders', () => {
      it('THEN should only show the add button', async () => {
        await renderFields()

        expect(screen.getByTestId(WALLET_SCOPE_ADD_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(WALLET_SCOPE_LIST_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(WALLET_SCOPE_CLEAR_ALL_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN adding a scope', () => {
      it('THEN should append an empty row inside the list', async () => {
        await renderFields()

        await click(WALLET_SCOPE_ADD_TEST_ID)

        expect(latestScope).toEqual([EMPTY_SCOPE_ENTRY])
        expect(screen.getByTestId(WALLET_SCOPE_LIST_TEST_ID)).toBeInTheDocument()
        expect(screen.getAllByTestId(SCOPE_ROW_TYPE_TEST_ID)).toHaveLength(1)
      })
    })
  })

  describe('GIVEN several rows', () => {
    describe('WHEN it renders', () => {
      it('THEN should label the first row "Include" and the next ones "and"', async () => {
        await renderFields({ initial: [FEE_ROW, PRODUCT_ROW, PRODUCT_ROW] })

        const list = screen.getByTestId(WALLET_SCOPE_LIST_TEST_ID)

        expect(list).toHaveTextContent(/^Include.*and.*and/)
      })

      it('THEN should show the add and clear all actions', async () => {
        await renderFields({ initial: [FEE_ROW] })

        expect(screen.getByTestId(WALLET_SCOPE_ADD_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(WALLET_SCOPE_CLEAR_ALL_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN removing a row', () => {
      it('THEN should drop only that row', async () => {
        await renderFields({ initial: [FEE_ROW, PRODUCT_ROW] })

        await act(async () => {
          fireEvent.click(screen.getAllByTestId(SCOPE_ROW_REMOVE_TEST_ID)[0])
        })

        expect(latestScope).toEqual([PRODUCT_ROW])
      })
    })

    describe('WHEN clicking clear all', () => {
      it('THEN should empty the scope and go back to the add button only', async () => {
        await renderFields({ initial: [FEE_ROW, PRODUCT_ROW] })

        await click(WALLET_SCOPE_CLEAR_ALL_TEST_ID)

        expect(latestScope).toEqual([])
        expect(screen.queryByTestId(WALLET_SCOPE_LIST_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN a row has an error', () => {
      it('THEN should render the message on that row only', async () => {
        await renderFields({
          initial: [FEE_ROW, PRODUCT_ROW],
          getRowErrorMessage: (index) => (index === 1 ? 'Product not found' : undefined),
        })

        const errors = screen.getAllByTestId(SCOPE_ROW_ERROR_TEST_ID)

        expect(errors).toHaveLength(1)
        expect(errors[0]).toHaveTextContent('Product not found')
      })
    })
  })

  describe('GIVEN the block is disabled', () => {
    describe('WHEN it renders with rows', () => {
      it('THEN should hide every action', async () => {
        await renderFields({ initial: [FEE_ROW], disabled: true })

        expect(screen.queryByTestId(WALLET_SCOPE_ADD_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(WALLET_SCOPE_CLEAR_ALL_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(SCOPE_ROW_REMOVE_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN it renders without rows', () => {
      it('THEN should render nothing', async () => {
        await renderFields({ disabled: true })

        expect(screen.queryByTestId(WALLET_SCOPE_ADD_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN no fee type row', () => {
    describe('WHEN it renders', () => {
      it('THEN should keep the fee type option enabled on every row', async () => {
        await renderFields({ initial: [PRODUCT_ROW, PRODUCT_ROW] })

        const feeTypeOptions = screen.getAllByTestId(FEE_TYPE_OPTION_TEST_ID)

        expect(feeTypeOptions).toHaveLength(2)
        feeTypeOptions.forEach((option) => expect(option).toBeEnabled())
      })
    })
  })

  describe('GIVEN one fee type row', () => {
    describe('WHEN it renders', () => {
      it('THEN should keep the fee type option enabled on that row only', async () => {
        await renderFields({ initial: [PRODUCT_ROW, FEE_ROW, PRODUCT_ROW] })

        const feeTypeOptions = screen.getAllByTestId(FEE_TYPE_OPTION_TEST_ID)

        expect(feeTypeOptions[0]).toBeDisabled()
        expect(feeTypeOptions[1]).toBeEnabled()
        expect(feeTypeOptions[2]).toBeDisabled()
      })
    })

    describe('WHEN adding a scope', () => {
      it('THEN should set the new row to the product type and lock its type', async () => {
        await renderFields({ initial: [FEE_ROW] })

        await click(WALLET_SCOPE_ADD_TEST_ID)

        expect(latestScope?.[1]?.type).toBe(PRODUCT_SCOPE_TYPE)
        expect(screen.getAllByTestId(SCOPE_ROW_TYPE_TEST_ID)[1]).toBeDisabled()
      })
    })
  })

  describe('GIVEN the scope type options', () => {
    describe('WHEN they are built', () => {
      it('THEN should give the product option a list label distinct from its selected label', async () => {
        await renderFields({ initial: [PRODUCT_ROW] })

        const productOption = getLastTypeOptions().find(({ value }) => value === PRODUCT_SCOPE_TYPE)

        expect(productOption?.labelNode).toEqual(expect.any(String))
        expect(productOption?.labelNode).not.toBe(productOption?.label)
      })
    })
  })

  describe('GIVEN a product row with its filter line open', () => {
    describe('WHEN the filter options are built', () => {
      it('THEN should show each filter name with its code as description', async () => {
        await renderFields({ initial: [{ ...PRODUCT_ROW, isFilterAdded: true }] })

        expect(mockMultipleComboBoxData).toHaveBeenLastCalledWith([
          { value: 'EU', label: 'Europe', description: 'EU' },
        ])
      })
    })
  })
})
