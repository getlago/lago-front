import { act, renderHook } from '@testing-library/react'
import { ReactNode } from 'react'

import { CentralizedDialogProps } from '~/components/dialogs/CentralizedDialog'
import { addToast, onNetworkError } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  DeleteWhopIntegrationDialogFragment,
  GetWhopIntegrationsListDocument,
} from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { useDeleteWhopIntegrationDialog } from '../DeleteWhopIntegrationDialog'

const mockCentralizedDialogOpen = jest.fn()
const mockDeleteWhop = jest.fn()

jest.mock('~/components/dialogs/CentralizedDialog', () => ({
  useCentralizedDialog: () => ({ open: mockCentralizedDialogOpen, close: jest.fn() }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/core/apolloClient/evictFromCache', () => ({
  evictFromCache: jest.fn(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useDeleteWhopIntegrationMutation: () => [mockDeleteWhop],
}))

const wrapper = ({ children }: { children: ReactNode }): JSX.Element => (
  <AllTheProviders>{children}</AllTheProviders>
)

const PROVIDER: DeleteWhopIntegrationDialogFragment = {
  __typename: 'WhopProvider',
  id: 'whop-1',
  name: 'Whop Prod',
}

const getProps = (
  provider: DeleteWhopIntegrationDialogFragment | null = PROVIDER,
  callback?: () => void,
): CentralizedDialogProps => {
  const { result } = renderHook(() => useDeleteWhopIntegrationDialog(), { wrapper })

  return result.current.getDeleteWhopIntegrationDialogProps({ provider, callback })
}

describe('useDeleteWhopIntegrationDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the dialog props are built', () => {
    it('THEN keeps the dialog open and toasts on network errors', () => {
      expect(getProps()).toEqual(
        expect.objectContaining({
          colorVariant: 'danger',
          closeOnError: false,
          onError: onNetworkError,
        }),
      )
    })
  })

  describe('GIVEN the delete succeeds', () => {
    it('THEN evicts the connection, runs the callback and toasts success', async () => {
      const callback = jest.fn()

      mockDeleteWhop.mockResolvedValue({ data: { destroyPaymentProvider: { id: 'whop-1' } } })

      const props = getProps(PROVIDER, callback)

      await act(async () => {
        await props.onAction()
      })

      expect(mockDeleteWhop).toHaveBeenCalledWith({ variables: { input: { id: 'whop-1' } } })
      expect(evictFromCache).toHaveBeenCalledWith(expect.anything(), {
        id: 'whop-1',
        __typename: 'WhopProvider',
        listFieldName: 'paymentProviders',
        listQueryDocument: GetWhopIntegrationsListDocument,
      })
      expect(callback).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })
  })

  describe('GIVEN the API returns no deleted connection', () => {
    it('THEN leaves the cache and the callback untouched', async () => {
      const callback = jest.fn()

      mockDeleteWhop.mockResolvedValue({ data: { destroyPaymentProvider: null } })

      const props = getProps(PROVIDER, callback)

      await act(async () => {
        await props.onAction()
      })

      expect(evictFromCache).not.toHaveBeenCalled()
      expect(callback).not.toHaveBeenCalled()
      expect(addToast).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the delete fails on the network', () => {
    it('THEN rejects so the dialog stays open, without running the callback', async () => {
      const networkError = new Error('Network error')
      const callback = jest.fn()

      mockDeleteWhop.mockRejectedValue(networkError)

      const props = getProps(PROVIDER, callback)

      await expect(props.onAction()).rejects.toBe(networkError)
      expect(callback).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN no provider is loaded', () => {
    it('THEN does not call the API', async () => {
      const props = getProps(null)

      await act(async () => {
        await props.onAction()
      })

      expect(mockDeleteWhop).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the dialog is opened directly', () => {
    it('THEN opens the centralized dialog with the delete props', () => {
      mockCentralizedDialogOpen.mockResolvedValue({ reason: 'close' })

      const { result } = renderHook(() => useDeleteWhopIntegrationDialog(), { wrapper })

      act(() => {
        result.current.openDeleteWhopIntegrationDialog({ provider: PROVIDER })
      })

      expect(mockCentralizedDialogOpen).toHaveBeenCalledWith(
        expect.objectContaining({ closeOnError: false, onError: onNetworkError }),
      )
    })
  })
})
