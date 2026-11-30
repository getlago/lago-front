import { act, renderHook } from '@testing-library/react'

import { contractForDrawerFixture } from '~/components/contracts/drawers/contract/__tests__/fixtures'
import { ContractStatusEnum } from '~/generated/graphql'

import {
  CONTRACT_TABLE_CANCEL_TEST_ID,
  CONTRACT_TABLE_COPY_EXTERNAL_ID_TEST_ID,
  CONTRACT_TABLE_PUBLISH_TEST_ID,
  CONTRACT_TABLE_TERMINATE_TEST_ID,
  useContractTableActions,
} from '../useContractTableActions'

const mockCopyContractExternalId = jest.fn()
const mockOpenTerminateContractDialog = jest.fn()
const mockPublishContract = jest.fn()
const mockCanTerminateContract = jest.fn()
const mockCanEditContract = jest.fn()

jest.mock('../useCopyContractExternalId', () => ({
  useCopyContractExternalId: () => ({
    copyContractExternalId: mockCopyContractExternalId,
    copyContractExternalIdLabel: 'Copy external ID',
  }),
}))

jest.mock('../usePublishContract', () => ({
  ...jest.requireActual('../usePublishContract'),
  usePublishContract: () => ({ publishContract: mockPublishContract }),
}))

jest.mock('../useTerminateContractDialog', () => ({
  getContractTerminationCopy: jest.requireActual('../useTerminateContractDialog')
    .getContractTerminationCopy,
  useTerminateContractDialog: () => ({
    openTerminateContractDialog: mockOpenTerminateContractDialog,
  }),
}))

jest.mock('~/hooks/useContractPermissionsActions', () => ({
  useContractPermissionsActions: () => ({
    canTerminateContract: mockCanTerminateContract,
    canEditContract: mockCanEditContract,
  }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

const contract = { ...contractForDrawerFixture, externalId: 'external-contract-1' }

describe('useContractTableActions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCanTerminateContract.mockReturnValue(true)
    mockCanEditContract.mockReturnValue(true)
  })

  it('keeps Copy external ID as the first action', () => {
    const { result } = renderHook(() => useContractTableActions())
    const actions = result.current.getContractTableActions(contract)

    expect(actions[0]).toEqual(
      expect.objectContaining({ dataTest: CONTRACT_TABLE_COPY_EXTERNAL_ID_TEST_ID }),
    )

    act(() => actions[0]?.onAction?.(contract))
    expect(mockCopyContractExternalId).toHaveBeenCalledWith('external-contract-1')
  })

  it.each([
    [ContractStatusEnum.Active, CONTRACT_TABLE_TERMINATE_TEST_ID],
    [ContractStatusEnum.Pending, CONTRACT_TABLE_CANCEL_TEST_ID],
    [ContractStatusEnum.Draft, CONTRACT_TABLE_CANCEL_TEST_ID],
  ])('adds the matching lifecycle action for %s contracts', (status, dataTest) => {
    const { result } = renderHook(() => useContractTableActions())
    const target = { ...contract, status }
    const actions = result.current.getContractTableActions(target)
    const lifecycleAction = actions.at(-1)

    expect(lifecycleAction).toEqual(expect.objectContaining({ dataTest }))

    act(() => lifecycleAction?.onAction?.(target))
    expect(mockOpenTerminateContractDialog).toHaveBeenCalledWith(target)
  })

  it('adds the publish action between copy and cancel for a draft contract', () => {
    const { result } = renderHook(() => useContractTableActions())
    const target = { ...contract, status: ContractStatusEnum.Draft }
    const actions = result.current.getContractTableActions(target)

    expect(actions[1]).toEqual(
      expect.objectContaining({ dataTest: CONTRACT_TABLE_PUBLISH_TEST_ID }),
    )

    act(() => actions[1]?.onAction?.(target))
    expect(mockPublishContract).toHaveBeenCalledWith('contract-1')
  })

  it.each([ContractStatusEnum.Active, ContractStatusEnum.Pending])(
    'hides the publish action for a %s contract',
    (status) => {
      const { result } = renderHook(() => useContractTableActions())
      const target = { ...contract, status }
      const actions = result.current.getContractTableActions(target)

      expect(
        actions.find((action) => action.dataTest === CONTRACT_TABLE_PUBLISH_TEST_ID),
      ).toBeUndefined()
    },
  )

  it('hides the publish action for a draft contract without contractsUpdate', () => {
    mockCanEditContract.mockReturnValue(false)
    const { result } = renderHook(() => useContractTableActions())
    const target = { ...contract, status: ContractStatusEnum.Draft }
    const actions = result.current.getContractTableActions(target)

    expect(
      actions.find((action) => action.dataTest === CONTRACT_TABLE_PUBLISH_TEST_ID),
    ).toBeUndefined()
  })

  it.each([ContractStatusEnum.Canceled, ContractStatusEnum.Terminated])(
    'hides the lifecycle action for %s contracts',
    (status) => {
      const { result } = renderHook(() => useContractTableActions())

      expect(result.current.getContractTableActions({ ...contract, status })).toHaveLength(1)
    },
  )

  it('hides the lifecycle action without contractsUpdate', () => {
    mockCanTerminateContract.mockReturnValue(false)
    const { result } = renderHook(() => useContractTableActions())

    expect(result.current.getContractTableActions(contract)).toHaveLength(1)
    expect(mockCanTerminateContract).toHaveBeenCalledWith(ContractStatusEnum.Active)
  })
})
