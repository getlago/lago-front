import { fireEvent, render, screen } from '@testing-library/react'

import { AllTheProviders } from '~/test-utils'

import { FiltersItemContractWalletTransactionAllocationCode } from '../FiltersItemContractWalletTransactionAllocationCode'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string): string =>
      jest.requireActual('../../../../../../translations/base.json')[key] ?? key,
  }),
}))

describe('FiltersItemContractWalletTransactionAllocationCode', () => {
  it('GIVEN no value WHEN typing a code THEN should send it as typed', () => {
    const setFilterValue = jest.fn()

    render(
      <FiltersItemContractWalletTransactionAllocationCode
        value={undefined}
        setFilterValue={setFilterValue}
      />,
      {
        wrapper: AllTheProviders,
      },
    )
    fireEvent.change(screen.getByPlaceholderText('Type a code'), {
      target: { value: 'monthly_grant' },
    })

    expect(setFilterValue).toHaveBeenCalledWith('monthly_grant')
  })
})
