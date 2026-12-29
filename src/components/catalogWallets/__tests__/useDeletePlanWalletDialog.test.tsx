import { act, renderHook, RenderHookResult } from '@testing-library/react'
import { ReactNode } from 'react'

import { CentralizedDialogProps } from '~/components/dialogs/CentralizedDialog'
import { addToast } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  DestroyPlanWalletDocument,
  GetPlanWalletsForWalletsSectionDocument,
} from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { useDeletePlanWalletDialog } from '../useDeletePlanWalletDialog'

const mockDialogOpen = jest.fn()

jest.mock('~/components/dialogs/CentralizedDialog', () => ({
  useCentralizedDialog: () => ({ open: mockDialogOpen }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/core/apolloClient/evictFromCache', () => ({
  evictFromCache: jest.fn(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

const buildDestroyMock = (
  destroyPlanWallet: { __typename: 'PlanWallet'; id: string } | null,
  onRequest?: jest.Mock,
): TestMocksType[number] => ({
  request: { query: DestroyPlanWalletDocument, variables: { input: { id: 'wallet-1' } } },
  result: () => {
    onRequest?.()

    return { data: { destroyPlanWallet } }
  },
})

const renderDialogHook = (
  mocks: TestMocksType,
): RenderHookResult<ReturnType<typeof useDeletePlanWalletDialog>, unknown> =>
  renderHook(() => useDeletePlanWalletDialog(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AllTheProviders mocks={mocks}>{children}</AllTheProviders>
    ),
  })

const getLastDialogArgs = (): CentralizedDialogProps => mockDialogOpen.mock.calls.at(-1)?.[0]

describe('useDeletePlanWalletDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN a plan wallet id', () => {
    describe('WHEN the dialog opens', () => {
      it('THEN should open a danger dialog that stays open on error', () => {
        const { result } = renderDialogHook([])

        act(() => result.current.openDeletePlanWalletDialog('wallet-1'))

        expect(mockDialogOpen).toHaveBeenCalledWith(
          expect.objectContaining({
            title: expect.any(String),
            description: expect.any(String),
            colorVariant: 'danger',
            cancelOrCloseText: 'cancel',
            closeOnError: false,
          }),
        )
      })
    })

    describe('WHEN the deletion is confirmed and the mutation returns the id', () => {
      it('THEN should destroy the wallet, evict it from the list cache and show a success toast', async () => {
        const onRequest = jest.fn()
        const { result } = renderDialogHook([
          buildDestroyMock({ __typename: 'PlanWallet', id: 'wallet-1' }, onRequest),
        ])

        act(() => result.current.openDeletePlanWalletDialog('wallet-1'))

        await act(async () => {
          await getLastDialogArgs().onAction()
        })

        expect(onRequest).toHaveBeenCalledTimes(1)
        expect(evictFromCache).toHaveBeenCalledWith(expect.anything(), {
          id: 'wallet-1',
          __typename: 'PlanWallet',
          listFieldName: 'planWallets',
          listQueryDocument: GetPlanWalletsForWalletsSectionDocument,
        })
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })

      it('THEN should call the onDeleted callback once', async () => {
        const onDeleted = jest.fn()
        const { result } = renderDialogHook([
          buildDestroyMock({ __typename: 'PlanWallet', id: 'wallet-1' }),
        ])

        act(() => result.current.openDeletePlanWalletDialog('wallet-1', onDeleted))

        expect(onDeleted).not.toHaveBeenCalled()

        await act(async () => {
          await getLastDialogArgs().onAction()
        })

        expect(onDeleted).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the mutation returns no id', () => {
      it('THEN should neither evict nor show a success toast', async () => {
        const { result } = renderDialogHook([buildDestroyMock(null)])

        act(() => result.current.openDeletePlanWalletDialog('wallet-1'))

        await act(async () => {
          await getLastDialogArgs().onAction()
        })

        expect(evictFromCache).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })

      it('THEN should not call the onDeleted callback', async () => {
        const onDeleted = jest.fn()
        const { result } = renderDialogHook([buildDestroyMock(null)])

        act(() => result.current.openDeletePlanWalletDialog('wallet-1', onDeleted))

        await act(async () => {
          await getLastDialogArgs().onAction()
        })

        expect(onDeleted).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the delete request fails on the network', () => {
      it('THEN should reject without a success toast and show a danger toast on error', async () => {
        const { result } = renderDialogHook([
          {
            request: {
              query: DestroyPlanWalletDocument,
              variables: { input: { id: 'wallet-1' } },
            },
            error: new Error('Network error'),
          },
        ])

        act(() => result.current.openDeletePlanWalletDialog('wallet-1'))

        const args = getLastDialogArgs()
        let caughtError: Error | undefined

        await act(async () => {
          try {
            await args.onAction()
          } catch (error) {
            caughtError = error as Error
          }
        })

        expect(caughtError).toBeDefined()
        expect(evictFromCache).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))

        act(() => args.onError?.(caughtError as Error))

        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })
    })
  })
})
