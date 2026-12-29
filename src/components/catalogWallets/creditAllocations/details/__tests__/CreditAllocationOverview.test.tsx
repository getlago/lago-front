import { fireEvent, render, screen } from '@testing-library/react'
import { ComponentProps } from 'react'

import { AllTheProviders } from '~/test-utils'

import {
  buildBillingCycleAllocation,
  buildOngoingBalanceAllocation,
  buildRateCard,
  STORAGE_FILTER,
} from '../../__tests__/fixtures'
import {
  CREDIT_ALLOCATION_OVERVIEW_EDIT_TEST_ID,
  CreditAllocationOverview,
} from '../CreditAllocationOverview'

const renderOverview = async (
  props: Partial<ComponentProps<typeof CreditAllocationOverview>> = {},
): Promise<void> => {
  render(
    <CreditAllocationOverview
      owner="plan"
      allocation={buildBillingCycleAllocation()}
      appliedRateCards={[
        buildRateCard(),
        buildRateCard({ id: 'card-2', productFilter: STORAGE_FILTER }),
      ]}
      {...props}
    />,
    { wrapper: AllTheProviders },
  )
  await screen.findByText('Allocation name')
}

const getRowValue = (label: string): string | null | undefined =>
  screen.getByText(label).nextElementSibling?.textContent

describe('CreditAllocationOverview', () => {
  describe('GIVEN a billing cycle allocation', () => {
    it.each([
      ['Allocation name', 'monthly_grant'],
      ['Allocation code', 'monthly_grant'],
      ['Priority', '10'],
      ['Trigger', 'Billing cycle'],
      ['Linked to product', 'Storage'],
      ['Credit granted', '$100.00'],
    ])('THEN "%s" should read "%s"', async (label, value) => {
      await renderOverview()

      expect(getRowValue(label)).toBe(value)
    })

    it.each([
      ['plan', 1, 'Runs for 1 billing cycle'],
      ['plan', 3, 'Runs for 3 billing cycles'],
      ['plan', null, 'Runs indefinitely'],
      ['contract', 3, '1/3 billing cycles'],
      ['contract', null, 'Runs indefinitely'],
    ] as const)(
      'WHEN a %s allocation runs %s cycles THEN should read "%s"',
      async (owner, billingCycles, copy) => {
        await renderOverview({ owner, allocation: buildBillingCycleAllocation({ billingCycles }) })

        expect(getRowValue('Billing cycles')).toBe(copy)
      },
    )

    it('WHEN it targets a product THEN should link to the product', async () => {
      await renderOverview()

      expect(screen.getByText('Storage').closest('a')).toHaveAttribute(
        'href',
        expect.stringContaining('product-1'),
      )
    })

    it('WHEN it targets a filter THEN should link to the filter', async () => {
      await renderOverview({
        allocation: buildBillingCycleAllocation({ productFilterCode: 'europe' }),
      })

      expect(getRowValue('Linked to product filter')).toBe('Europe')
      expect(screen.queryByText('Linked to product')).not.toBeInTheDocument()
      expect(screen.getByText('Europe').closest('a')).toHaveAttribute(
        'href',
        expect.stringContaining('filter-1'),
      )
    })
  })

  describe('GIVEN an ongoing balance allocation', () => {
    it.each([
      ['Trigger', 'Ongoing balance'],
      ['Threshold', '$5.50'],
      ['Purchase amount', '$80.00'],
      ['Credit granted', '$100.00'],
    ])('THEN "%s" should read "%s"', async (label, value) => {
      await renderOverview({ allocation: buildOngoingBalanceAllocation() })

      expect(getRowValue(label)).toBe(value)
      expect(screen.queryByText('Billing cycles')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the edit button', () => {
    it('WHEN editing is allowed THEN should call onEdit', async () => {
      const onEdit = jest.fn()

      await renderOverview({ onEdit })
      fireEvent.click(screen.getByTestId(CREDIT_ALLOCATION_OVERVIEW_EDIT_TEST_ID))

      expect(onEdit).toHaveBeenCalledTimes(1)
    })

    it('WHEN editing is not allowed THEN should be hidden', async () => {
      await renderOverview()

      expect(screen.queryByTestId(CREDIT_ALLOCATION_OVERVIEW_EDIT_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
