import { render, screen, waitFor } from '@testing-library/react'

import { FiltersItemContract } from '~/components/Filters/graphql/filtersElements/FiltersItemContract'
import { filterDataInlineSeparator } from '~/components/Filters/presentation/types'
import { AllTheProviders, TestMocksType } from '~/test-utils'

jest.mock('~/components/Filters/graphql/useFilters', () => ({
  useFilters: () => ({
    displayInDialog: false,
  }),
}))

let mockHasContractsView = true

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermissions: () => mockHasContractsView,
  }),
}))

const mockSetFilterValue = jest.fn()

const renderComponent = (value?: string, mocks: TestMocksType = []) =>
  render(<FiltersItemContract value={value} setFilterValue={mockSetFilterValue} />, {
    wrapper: (props) => <AllTheProviders {...props} mocks={mocks} />,
  })

describe('FiltersItemContract', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasContractsView = true
  })

  describe('GIVEN no initial value', () => {
    it('THEN displays the combobox', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a value stored before the filter was a combobox', () => {
    it('THEN shows the raw id as the selection', async () => {
      renderComponent('contract_ext_1')

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toHaveValue('contract_ext_1')
      })
    })
  })

  describe('GIVEN a value picked from the combobox', () => {
    it('THEN shows its label before any search runs', async () => {
      renderComponent(`contract_ext_1${filterDataInlineSeparator}contract_ext_1 - Acme`)

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toHaveValue('contract_ext_1 - Acme')
      })
    })
  })

  describe('GIVEN a member without the contracts view permission', () => {
    it('THEN falls back to a text input holding the external id', async () => {
      mockHasContractsView = false

      renderComponent(`contract_ext_1${filterDataInlineSeparator}contract_ext_1 - Acme`)

      await waitFor(() => {
        expect(screen.getByRole('textbox')).toHaveValue('contract_ext_1')
      })
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })
  })
})
