import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  buildContractAppliedRateCard,
  FIXED_PRODUCT,
} from '~/components/appliedRateCards/details/__tests__/fixtures'
import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { ContractAppliedRateCardForDetailsFragment } from '~/generated/graphql'
import { render } from '~/test-utils'

import { useContractUnitsDrawer } from '../useContractUnitsDrawer'

const mockOpen = jest.fn<void, [FormDrawerProps]>()
const mockClose = jest.fn()
const mockUpdate = jest.fn()

jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: mockOpen, close: mockClose }),
}))
jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useUpdateContractAppliedRateCardMutation: () => [mockUpdate],
}))

const card = buildContractAppliedRateCard({ product: FIXED_PRODUCT, units: 10 })
const scheduledCard = buildContractAppliedRateCard({
  product: FIXED_PRODUCT,
  units: 10,
  scheduledUnits: 20,
  scheduledUnitsEffectiveAt: '2027-02-01T00:00:00Z',
})
const Host = ({ target }: { target: ContractAppliedRateCardForDetailsFragment }) => {
  const { openDrawer } = useContractUnitsDrawer()

  return <button onClick={() => openDrawer(target)}>Open</button>
}

const openEditor = async (target = card) => {
  render(<Host target={target} />)
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  const [drawer] = mockOpen.mock.calls[0]

  render(
    <>
      {drawer.children}
      {drawer.mainAction}
    </>,
  )
  return {
    input: within(screen.getByTestId('contract-units-input')).getByRole('textbox'),
    submit: drawer.form.submit,
  }
}

describe('active contract units', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUpdate.mockResolvedValue({ data: { updateContractAppliedRateCard: { id: card.id } } })
  })

  it.each(['now', 'next_billing_cycle'])('saves zero units with %s timing', async (timing) => {
    const { input, submit } = await openEditor()

    expect(input).toHaveValue('10')
    expect(screen.queryByText(/apply on save/i)).not.toBeInTheDocument()

    await userEvent.clear(input)
    await userEvent.type(input, '0')
    const now = screen.getByRole('radio', { name: /^Now\./ })
    const nextCycle = screen.getByRole('radio', { name: /^Next billing cycle\./ })

    expect(now).toBeChecked()
    expect(nextCycle).not.toBeChecked()
    if (timing === 'next_billing_cycle') {
      await userEvent.click(nextCycle)
      expect(nextCycle).toBeChecked()
      expect(now).not.toBeChecked()
    }
    await act(async () => {
      await submit()
    })

    expect(mockUpdate).toHaveBeenCalledWith({
      variables: { input: { id: card.id, units: 0, applyUnits: timing } },
    })
    expect(mockClose).toHaveBeenCalled()
  })

  it('keeps the editor open if the update fails', async () => {
    mockUpdate.mockResolvedValue({ data: { updateContractAppliedRateCard: null } })
    const { input, submit } = await openEditor()

    await userEvent.clear(input)
    await userEvent.type(input, '15')
    await act(async () => {
      await submit()
    })

    expect(mockUpdate).toHaveBeenCalled()
    expect(mockClose).not.toHaveBeenCalled()
    expect(input).toHaveValue('15')
  })

  describe('WHEN the units are not changed', () => {
    it('THEN it shows an error and does not save', async () => {
      const { submit } = await openEditor()

      await act(async () => {
        await submit()
      })

      expect(screen.getByText('Enter units different from the current units')).toBeVisible()
      expect(mockUpdate).not.toHaveBeenCalled()
    })
  })

  describe('WHEN the units are cleared', () => {
    it('THEN it shows the field is required and does not save', async () => {
      const { input, submit } = await openEditor()

      await userEvent.clear(input)
      await act(async () => {
        await submit()
      })

      expect(screen.getByText('Field is required')).toBeVisible()
      expect(mockUpdate).not.toHaveBeenCalled()
    })
  })

  describe('WHEN a change is scheduled', () => {
    it('THEN it shows the scheduled change and cancels it with the current units on the next cycle', async () => {
      const { submit } = await openEditor(scheduledCard)

      expect(screen.getByText(/Scheduled change: 20 on .*2027/)).toBeVisible()
      await userEvent.click(screen.getByRole('radio', { name: /^Next billing cycle\./ }))
      await act(async () => {
        await submit()
      })

      expect(mockUpdate).toHaveBeenCalledWith({
        variables: {
          input: { id: scheduledCard.id, units: 10, applyUnits: 'next_billing_cycle' },
        },
      })
    })

    it('THEN keeping the current units now is rejected', async () => {
      const { submit } = await openEditor(scheduledCard)

      await act(async () => {
        await submit()
      })

      expect(screen.getByText('Enter units different from the current units')).toBeVisible()
      expect(mockUpdate).not.toHaveBeenCalled()
    })
  })
})
