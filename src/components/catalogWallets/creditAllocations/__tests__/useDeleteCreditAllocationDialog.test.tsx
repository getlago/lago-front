import { act, renderHook, RenderHookResult } from '@testing-library/react'
import { ReactNode } from 'react'

import { CentralizedDialogProps } from '~/components/dialogs/CentralizedDialog'
import { addToast } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  DestroyContractWalletCreditAllocationDocument,
  DestroyPlanWalletCreditAllocationDocument,
  GetContractWalletCreditAllocationsForSectionDocument,
  GetPlanWalletCreditAllocationsForSectionDocument,
} from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { useDeleteCreditAllocationDialog } from '../useDeleteCreditAllocationDialog'

const mockDialogOpen = jest.fn()

jest.mock('~/components/dialogs/CentralizedDialog', () => ({
  useCentralizedDialog: () => ({ open: mockDialogOpen }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/core/apolloClient/evictFromCache', () => ({ evictFromCache: jest.fn() }))

const OWNERS = [
  {
    owner: 'plan' as const,
    query: DestroyPlanWalletCreditAllocationDocument,
    field: 'destroyPlanWalletCreditAllocation',
    listFieldName: 'planWalletCreditAllocations',
    listQueryDocument: GetPlanWalletCreditAllocationsForSectionDocument,
  },
  {
    owner: 'contract' as const,
    query: DestroyContractWalletCreditAllocationDocument,
    field: 'destroyContractWalletCreditAllocation',
    listFieldName: 'contractWalletCreditAllocations',
    listQueryDocument: GetContractWalletCreditAllocationsForSectionDocument,
  },
]

const renderDialogHook = (
  mocks: TestMocksType,
): RenderHookResult<ReturnType<typeof useDeleteCreditAllocationDialog>, unknown> =>
  renderHook(() => useDeleteCreditAllocationDialog(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AllTheProviders mocks={mocks}>{children}</AllTheProviders>
    ),
  })

const getDialogArgs = (): CentralizedDialogProps => mockDialogOpen.mock.calls.at(-1)?.[0]

describe('useDeleteCreditAllocationDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe.each(OWNERS)(
    'GIVEN an allocation of a $owner wallet',
    ({ owner, query, field, listFieldName, listQueryDocument }) => {
      const request = { query, variables: { input: { id: 'allocation-1' } } }

      it('WHEN the dialog opens THEN should be a danger dialog staying open on error', () => {
        const { result } = renderDialogHook([])

        act(() => result.current.openDeleteCreditAllocationDialog({ owner, id: 'allocation-1' }))

        expect(getDialogArgs()).toEqual(
          expect.objectContaining({ colorVariant: 'danger', closeOnError: false }),
        )
      })

      it('WHEN the deletion succeeds THEN should evict it from its list, toast and notify', async () => {
        const onDeleted = jest.fn()
        const { result } = renderDialogHook([
          {
            request,
            result: {
              data: { [field]: { __typename: 'WalletCreditAllocation', id: 'allocation-1' } },
            },
          },
        ])

        act(() =>
          result.current.openDeleteCreditAllocationDialog({ owner, id: 'allocation-1', onDeleted }),
        )
        await act(async () => {
          await getDialogArgs().onAction()
        })

        expect(evictFromCache).toHaveBeenCalledWith(expect.anything(), {
          id: 'allocation-1',
          __typename: 'WalletCreditAllocation',
          listFieldName,
          listQueryDocument,
        })
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(onDeleted).toHaveBeenCalledTimes(1)
      })

      it('WHEN nothing is deleted THEN should neither evict, toast nor notify', async () => {
        const onDeleted = jest.fn()
        const { result } = renderDialogHook([{ request, result: { data: { [field]: null } } }])

        act(() =>
          result.current.openDeleteCreditAllocationDialog({ owner, id: 'allocation-1', onDeleted }),
        )
        await act(async () => {
          await getDialogArgs().onAction()
        })

        expect(evictFromCache).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalled()
        expect(onDeleted).not.toHaveBeenCalled()
      })
    },
  )

  describe('GIVEN the request fails', () => {
    it('THEN should show a danger toast', () => {
      const { result } = renderDialogHook([])

      act(() =>
        result.current.openDeleteCreditAllocationDialog({ owner: 'plan', id: 'allocation-1' }),
      )
      act(() => getDialogArgs().onError?.(new Error('Network error')))

      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
    })
  })
})
