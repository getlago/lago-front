import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps } from 'react'

import { FiltersItemContractWalletTransactionDirection } from '~/components/Filters/graphql/filtersElements/FiltersItemContractWalletTransactionDirection'
import { ContractWalletTransactionDirectionEnum } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => jest.requireActual('../../../../../../translations/base.json')[key],
  }),
}))

jest.mock('~/components/form', () => {
  const actual = jest.requireActual<typeof import('~/components/form')>('~/components/form')

  return {
    ...actual,
    ComboBox: (props: ComponentProps<typeof actual.ComboBox>) => (
      <actual.ComboBox {...props} virtualized={false} />
    ),
  }
})

const mockSetFilterValue = jest.fn()

const renderComponent = (value?: string): void => {
  render(
    <FiltersItemContractWalletTransactionDirection
      value={value}
      setFilterValue={mockSetFilterValue}
    />,
    {
      wrapper: AllTheProviders,
    },
  )
}

describe('FiltersItemContractWalletTransactionDirection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('GIVEN no value WHEN picking an option THEN should set its enum value', async () => {
    renderComponent()
    await userEvent.click(screen.getByRole('combobox'))

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Inbound',
      'Outbound',
    ])

    await userEvent.click(screen.getByRole('option', { name: 'Outbound' }))

    expect(mockSetFilterValue).toHaveBeenCalledWith(ContractWalletTransactionDirectionEnum.Outbound)
  })

  it('GIVEN a value THEN should show its label', () => {
    renderComponent(ContractWalletTransactionDirectionEnum.Outbound)

    expect(screen.getByRole('combobox')).toHaveValue('Outbound')
  })
})
