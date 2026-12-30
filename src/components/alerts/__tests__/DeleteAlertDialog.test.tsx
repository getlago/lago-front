import { act, renderHook, RenderHookResult } from '@testing-library/react'
import { ReactNode } from 'react'

import { CentralizedDialogProps } from '~/components/dialogs/CentralizedDialog'
import { addToast } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  DestroyContractAlertDocument,
  DestroyContractWalletAlertDocument,
  DestroyPlanWalletAlertDocument,
  DestroySubscriptionAlertDocument,
  GetContractAlertsForAlertsSectionDocument,
  GetContractWalletAlertsForSectionDocument,
  GetPlanWalletAlertsForSectionDocument,
} from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { useDeleteAlertDialog } from '../DeleteAlertDialog'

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

const buildMocks = (onContract: jest.Mock, onSubscription: jest.Mock): TestMocksType => [
  {
    request: { query: DestroyContractAlertDocument, variables: { input: { id: 'a1' } } },
    result: () => {
      onContract()

      return { data: { destroyContractAlert: { __typename: 'ContractAlert', id: 'a1' } } }
    },
  },
  {
    request: { query: DestroySubscriptionAlertDocument, variables: { input: { id: 'a1' } } },
    result: () => {
      onSubscription()

      return { data: { destroySubscriptionAlert: { __typename: 'Alert', id: 'a1' } } }
    },
  },
]

const renderDialogHook = (
  mocks: TestMocksType,
): RenderHookResult<ReturnType<typeof useDeleteAlertDialog>, unknown> =>
  renderHook(() => useDeleteAlertDialog(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AllTheProviders mocks={mocks}>{children}</AllTheProviders>
    ),
  })

const getLastDialogArgs = (): CentralizedDialogProps => mockDialogOpen.mock.calls.at(-1)?.[0]

describe('useDeleteAlertDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe.each([
    {
      alertKind: 'contract' as const,
      expectedContractCalls: 1,
      expectedSubscriptionCalls: 0,
      expectedEvictions: 1,
    },
    {
      alertKind: 'subscription' as const,
      expectedContractCalls: 0,
      expectedSubscriptionCalls: 1,
      expectedEvictions: 0,
    },
  ])(
    'GIVEN a $alertKind alert',
    ({ alertKind, expectedContractCalls, expectedSubscriptionCalls, expectedEvictions }) => {
      describe('WHEN the deletion is confirmed', () => {
        it('THEN should send only the matching mutation and show a success toast', async () => {
          const onContract = jest.fn()
          const onSubscription = jest.fn()
          const { result } = renderDialogHook(buildMocks(onContract, onSubscription))

          act(() => result.current.openDeleteAlertDialog({ alertKind, id: 'a1' }))

          const args = getLastDialogArgs()

          expect(args).toEqual(expect.objectContaining({ colorVariant: 'danger' }))

          await act(async () => {
            await args.onAction()
          })

          expect(onContract).toHaveBeenCalledTimes(expectedContractCalls)
          expect(onSubscription).toHaveBeenCalledTimes(expectedSubscriptionCalls)
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
          expect(evictFromCache).toHaveBeenCalledTimes(expectedEvictions)
        })
      })
    },
  )

  describe('GIVEN a deleted contract alert', () => {
    describe('WHEN the mutation returns its id', () => {
      it('THEN should evict it from the alerts list cache', async () => {
        const { result } = renderDialogHook(buildMocks(jest.fn(), jest.fn()))

        act(() => result.current.openDeleteAlertDialog({ alertKind: 'contract', id: 'a1' }))

        await act(async () => {
          await getLastDialogArgs().onAction()
        })

        expect(evictFromCache).toHaveBeenCalledWith(expect.anything(), {
          id: 'a1',
          __typename: 'ContractAlert',
          listFieldName: 'contractAlerts',
          listQueryDocument: GetContractAlertsForAlertsSectionDocument,
        })
      })
    })
  })

  describe.each([
    {
      alertKind: 'planWallet' as const,
      query: DestroyPlanWalletAlertDocument,
      field: 'destroyPlanWalletAlert',
      listFieldName: 'planWalletAlerts',
      listQueryDocument: GetPlanWalletAlertsForSectionDocument,
    },
    {
      alertKind: 'contractWallet' as const,
      query: DestroyContractWalletAlertDocument,
      field: 'destroyContractWalletAlert',
      listFieldName: 'contractWalletAlerts',
      listQueryDocument: GetContractWalletAlertsForSectionDocument,
    },
  ])(
    'GIVEN a $alertKind alert',
    ({ alertKind, query, field, listFieldName, listQueryDocument }) => {
      const confirmDeletion = async (
        result: { __typename: string; id: string } | null,
        onDeleted: () => void,
      ): Promise<void> => {
        const { result: hook } = renderDialogHook([
          {
            request: { query, variables: { input: { id: 'a1' } } },
            result: { data: { [field]: result } },
          },
        ])

        act(() => hook.current.openDeleteAlertDialog({ alertKind, id: 'a1', onDeleted }))
        await act(async () => {
          await getLastDialogArgs().onAction()
        })
      }

      it('WHEN it is deleted THEN should evict it from its own list and call back', async () => {
        const onDeleted = jest.fn()

        await confirmDeletion({ __typename: 'WalletAlert', id: 'a1' }, onDeleted)

        expect(evictFromCache).toHaveBeenCalledWith(expect.anything(), {
          id: 'a1',
          __typename: 'WalletAlert',
          listFieldName,
          listQueryDocument,
        })
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(onDeleted).toHaveBeenCalledTimes(1)
      })

      it('WHEN the mutation returns no id THEN should evict nothing', async () => {
        const onDeleted = jest.fn()

        await confirmDeletion(null, onDeleted)

        expect(evictFromCache).not.toHaveBeenCalled()
        expect(onDeleted).not.toHaveBeenCalled()
      })
    },
  )

  describe('GIVEN an onDeleted callback', () => {
    describe('WHEN the mutation returns the deleted id', () => {
      it('THEN should call onDeleted once after the success toast', async () => {
        const onDeleted = jest.fn()
        const { result } = renderDialogHook(buildMocks(jest.fn(), jest.fn()))

        act(() =>
          result.current.openDeleteAlertDialog({ alertKind: 'contract', id: 'a1', onDeleted }),
        )

        await act(async () => {
          await getLastDialogArgs().onAction()
        })

        expect(onDeleted).toHaveBeenCalledTimes(1)
        expect(jest.mocked(addToast).mock.invocationCallOrder[0]).toBeLessThan(
          onDeleted.mock.invocationCallOrder[0],
        )
      })
    })

    describe('WHEN the mutation returns no id', () => {
      it('THEN should not call onDeleted', async () => {
        const onDeleted = jest.fn()
        const { result } = renderDialogHook([
          {
            request: { query: DestroyContractAlertDocument, variables: { input: { id: 'a1' } } },
            result: { data: { destroyContractAlert: null } },
          },
        ])

        act(() =>
          result.current.openDeleteAlertDialog({ alertKind: 'contract', id: 'a1', onDeleted }),
        )

        await act(async () => {
          await getLastDialogArgs().onAction()
        })

        expect(onDeleted).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })
    })
  })

  describe('GIVEN both alert kinds', () => {
    describe('WHEN their dialogs open', () => {
      it('THEN should share the title but use kind-specific description and action', () => {
        const { result } = renderDialogHook([])

        act(() => result.current.openDeleteAlertDialog({ alertKind: 'contract', id: 'a1' }))
        const contractArgs = getLastDialogArgs()

        act(() => result.current.openDeleteAlertDialog({ alertKind: 'subscription', id: 'a1' }))
        const subscriptionArgs = getLastDialogArgs()

        expect(contractArgs.title).toBe(subscriptionArgs.title)
        expect(contractArgs.description).not.toBe(subscriptionArgs.description)
        expect(contractArgs.actionText).not.toBe(subscriptionArgs.actionText)
        expect(contractArgs.cancelOrCloseText).toBe('cancel')
        expect(subscriptionArgs.cancelOrCloseText).toBe('close')
      })
    })
  })

  describe('GIVEN both wallet alert kinds', () => {
    it('WHEN their dialogs open THEN should each use their own copy', () => {
      const { result } = renderDialogHook([])

      act(() => result.current.openDeleteAlertDialog({ alertKind: 'planWallet', id: 'a1' }))
      const planArgs = getLastDialogArgs()

      act(() => result.current.openDeleteAlertDialog({ alertKind: 'contractWallet', id: 'a1' }))
      const contractArgs = getLastDialogArgs()

      expect(planArgs.title).not.toBe(contractArgs.title)
      expect(planArgs.description).not.toBe(contractArgs.description)
    })
  })

  describe('GIVEN the delete request fails on the network', () => {
    describe('WHEN the deletion is confirmed', () => {
      it('THEN should keep the dialog open and show a danger toast instead of a success one', async () => {
        const { result } = renderDialogHook([
          {
            request: { query: DestroyContractAlertDocument, variables: { input: { id: 'a1' } } },
            error: new Error('Network error'),
          },
        ])

        act(() => result.current.openDeleteAlertDialog({ alertKind: 'contract', id: 'a1' }))

        const args = getLastDialogArgs()

        expect(args.closeOnError).toBe(false)

        let caughtError: Error | undefined

        await act(async () => {
          try {
            await args.onAction()
          } catch (error) {
            caughtError = error as Error
          }
        })

        expect(caughtError).toBeDefined()
        expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))

        act(() => args.onError?.(caughtError as Error))

        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })
    })
  })
})
