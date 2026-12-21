import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { render } from '~/test-utils'

import { DropdownActionButton, DropdownActionButtonItem } from '../DropdownActionButton'

describe('DropdownActionButton', () => {
  describe('GIVEN a dataTest prop', () => {
    it('THEN should render the trigger with that dataTest', () => {
      render(<DropdownActionButton label="More actions" items={[]} dataTest="dropdown-trigger" />)

      expect(screen.getByTestId('dropdown-trigger')).toBeInTheDocument()
    })
  })

  describe('GIVEN visible and hidden items', () => {
    const items: DropdownActionButtonItem[] = [
      { label: 'Delete', onClick: jest.fn(), danger: true, dataTest: 'delete-item' },
      { label: 'Hidden item', onClick: jest.fn(), hidden: true },
    ]

    describe('WHEN the trigger is clicked', () => {
      it('THEN should show visible items and hide hidden items', async () => {
        const user = userEvent.setup()

        render(
          <DropdownActionButton label="More actions" items={items} dataTest="dropdown-trigger" />,
        )

        await user.click(screen.getByTestId('dropdown-trigger'))

        expect(screen.getByTestId('delete-item')).toBeInTheDocument()
        expect(screen.queryByText('Hidden item')).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN an item with a tooltip and disabled', () => {
    const items: DropdownActionButtonItem[] = [
      {
        label: 'Disabled item',
        onClick: jest.fn(),
        disabled: true,
        tooltip: 'This action is not available',
        dataTest: 'tooltip-item',
      },
    ]

    describe('WHEN the dropdown is opened', () => {
      it('THEN should display the disabled item', async () => {
        const user = userEvent.setup()

        render(<DropdownActionButton label="Actions" items={items} dataTest="dropdown-tooltip" />)

        await user.click(screen.getByTestId('dropdown-tooltip'))

        expect(screen.getByTestId('tooltip-item')).toBeInTheDocument()
        expect(screen.getByTestId('tooltip-item')).toBeDisabled()
      })
    })
  })

  describe('GIVEN items with startIcon and endIcon', () => {
    const items: DropdownActionButtonItem[] = [
      { label: 'Add item', onClick: jest.fn(), startIcon: 'plus', dataTest: 'add-item' },
      { label: 'Premium item', onClick: jest.fn(), endIcon: 'sparkles', dataTest: 'premium-item' },
    ]

    describe('WHEN the dropdown is opened', () => {
      it('THEN should render the startIcon and endIcon', async () => {
        const user = userEvent.setup()

        render(<DropdownActionButton label="Actions" items={items} dataTest="dropdown-icons" />)

        await user.click(screen.getByTestId('dropdown-icons'))

        expect(screen.getByTestId('plus/medium')).toBeInTheDocument()
        expect(screen.getByTestId('sparkles/medium')).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the disabled prop', () => {
    it('THEN should disable the trigger button', () => {
      render(
        <DropdownActionButton
          label="More actions"
          items={[]}
          dataTest="dropdown-trigger"
          disabled
        />,
      )

      expect(screen.getByTestId('dropdown-trigger')).toBeDisabled()
    })
  })

  describe('GIVEN the loading prop', () => {
    it('THEN should show a loading spinner on the trigger button', () => {
      render(
        <DropdownActionButton
          label="More actions"
          items={[]}
          dataTest="dropdown-trigger"
          loading
        />,
      )

      expect(screen.getByTestId('processing/medium')).toBeInTheDocument()
    })
  })
})
