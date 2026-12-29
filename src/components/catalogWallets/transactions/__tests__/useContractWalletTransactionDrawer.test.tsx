import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps } from 'react'
import { useParams } from 'react-router'

import { CentralizedDrawerProps } from '~/components/drawers/CentralizedDrawer'
import { AllTheProviders } from '~/test-utils'

import { ContractWalletTransactionDetails } from '../ContractWalletTransactionDetails'
import {
  TRANSACTION_DRAWER_CLOSE_TEST_ID,
  useContractWalletTransactionDrawer,
} from '../useContractWalletTransactionDrawer'

const mockOpen = jest.fn<void, [CentralizedDrawerProps]>()
const mockClose = jest.fn()
const mockDetails = jest.fn<null, [ComponentProps<typeof ContractWalletTransactionDetails>]>(
  () => null,
)

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: mockOpen, close: mockClose, update: jest.fn() }),
}))

jest.mock('../ContractWalletTransactionDetails', () => ({
  ContractWalletTransactionDetails: (
    props: ComponentProps<typeof ContractWalletTransactionDetails>,
  ) => mockDetails(props),
}))

const openDrawer = (onClose?: () => void): CentralizedDrawerProps => {
  const { result } = renderHook(() => useContractWalletTransactionDrawer(), {
    wrapper: AllTheProviders,
  })

  act(() => result.current.openDrawer({ transactionId: 'transaction-1', onClose }))

  const drawerProps = mockOpen.mock.calls[0][0]

  render(
    <>
      {drawerProps.children}
      {drawerProps.actions}
    </>,
  )

  return drawerProps
}

describe('useContractWalletTransactionDrawer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useParams).mockReturnValue({ organizationSlug: 'acme' })
  })

  describe('GIVEN the drawer is opened', () => {
    it('THEN should render the details with the transaction and the org slug', () => {
      openDrawer()

      expect(mockDetails).toHaveBeenCalledWith(
        expect.objectContaining({ transactionId: 'transaction-1', organizationSlug: 'acme' }),
      )
    })

    it('WHEN the close button is used THEN should close and notify the opener', async () => {
      const onClose = jest.fn()

      openDrawer(onClose)
      await userEvent.click(screen.getByTestId(TRANSACTION_DRAWER_CLOSE_TEST_ID))

      expect(mockClose).toHaveBeenCalledTimes(1)
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('WHEN the transaction is not found THEN should close and notify the opener', () => {
      const onClose = jest.fn()

      openDrawer(onClose)
      mockDetails.mock.calls[0][0].onNotFound()

      expect(mockClose).toHaveBeenCalledTimes(1)
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('WHEN the drawer closes itself THEN should notify the opener', () => {
      const onClose = jest.fn()

      openDrawer(onClose).onClose?.()

      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })
})
