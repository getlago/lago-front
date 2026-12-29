import { ApolloError } from '@apollo/client'
import { act, renderHook } from '@testing-library/react'
import { ReactNode } from 'react'

import { CentralizedDialogProps } from '~/components/dialogs/CentralizedDialog'
import { addToast } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  DeleteFonoaIntegrationDialogFragment,
  GetFonoaIntegrationsListDocument,
} from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { useDeleteFonoaIntegrationDialog } from '../DeleteFonoaIntegrationDialog'

const mockCentralizedDialogOpen = jest.fn()
const mockDestroyFonoa = jest.fn()

jest.mock('~/components/dialogs/CentralizedDialog', () => ({
  useCentralizedDialog: () => ({ open: mockCentralizedDialogOpen, close: jest.fn() }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

const mockNetworkToast = jest.fn()

jest.mock('~/core/apolloClient/reactiveVars/toastVar', () => ({
  ...jest.requireActual('~/core/apolloClient/reactiveVars/toastVar'),
  addToast: (...args: unknown[]) => mockNetworkToast(...args),
}))

jest.mock('~/core/apolloClient/evictFromCache', () => ({
  evictFromCache: jest.fn(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useDestroyFonoaIntegrationMutation: () => [mockDestroyFonoa],
}))

const wrapper = ({ children }: { children: ReactNode }): JSX.Element => (
  <AllTheProviders>{children}</AllTheProviders>
)

const PROVIDER: DeleteFonoaIntegrationDialogFragment = {
  __typename: 'FonoaIntegration',
  id: 'fonoa-1',
  name: 'Fonoa Prod',
}

const openDialog = (callback?: () => void): CentralizedDialogProps => {
  const { result } = renderHook(() => useDeleteFonoaIntegrationDialog(), { wrapper })

  act(() => {
    result.current.openDeleteFonoaIntegrationDialog({ provider: PROVIDER, callback })
  })

  return mockCentralizedDialogOpen.mock.calls.at(-1)?.[0]
}

describe('useDeleteFonoaIntegrationDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the dialog is opened', () => {
    it('THEN should open a danger dialog named after the connection', () => {
      expect(openDialog()).toEqual(
        expect.objectContaining({
          title: 'text_658461066530343fe1808cd7',
          description: 'text_1797889460615ikvsm7obqqu',
          colorVariant: 'danger',
        }),
      )
    })
  })

  describe('GIVEN the delete fails on the network', () => {
    it('THEN should keep the dialog open, skip the callback and toast the error', async () => {
      const callback = jest.fn()
      const networkError = new ApolloError({ networkError: new Error('offline') })

      mockDestroyFonoa.mockRejectedValue(networkError)
      const dialog = openDialog(callback)

      expect(dialog.closeOnError).toBe(false)
      await expect(dialog.onAction?.()).rejects.toBe(networkError)

      dialog.onError?.(networkError)

      expect(callback).not.toHaveBeenCalled()
      expect(mockNetworkToast).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'danger',
          translateKey: 'text_622f7a3dc32ce100c46a5154',
        }),
      )
    })
  })

  describe('GIVEN the delete succeeds', () => {
    it('THEN should evict the connection, run the callback and toast success', async () => {
      const callback = jest.fn()

      mockDestroyFonoa.mockResolvedValue({ data: { destroyIntegration: { id: 'fonoa-1' } } })

      const props = openDialog(callback)

      await act(async () => {
        await props.onAction()
      })

      expect(mockDestroyFonoa).toHaveBeenCalledWith({ variables: { input: { id: 'fonoa-1' } } })
      expect(evictFromCache).toHaveBeenCalledWith(expect.anything(), {
        id: 'fonoa-1',
        __typename: 'FonoaIntegration',
        listFieldName: 'integrations',
        listQueryDocument: GetFonoaIntegrationsListDocument,
      })
      expect(callback).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith({
        message: 'text_17978894606152ny8cyxbl9v',
        severity: 'success',
      })
    })
  })

  describe('GIVEN the API returns no deleted connection', () => {
    it('THEN should leave the cache and the callback untouched', async () => {
      const callback = jest.fn()

      mockDestroyFonoa.mockResolvedValue({ data: { destroyIntegration: null } })

      const props = openDialog(callback)

      await act(async () => {
        await props.onAction()
      })

      expect(evictFromCache).not.toHaveBeenCalled()
      expect(callback).not.toHaveBeenCalled()
      expect(addToast).not.toHaveBeenCalled()
    })
  })
})
