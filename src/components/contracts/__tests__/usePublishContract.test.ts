import { act, renderHook } from '@testing-library/react'

import { addToast } from '~/core/apolloClient'
import { ContractStatusEnum } from '~/generated/graphql'

import {
  PUBLISH_CONTRACT_ERROR_KEY,
  PUBLISH_CONTRACT_SUCCESS_KEY,
  usePublishContract,
} from '../usePublishContract'

const mockPublishContractMutation = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  usePublishContractMutation: () => [mockPublishContractMutation],
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

describe('usePublishContract', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockPublishContractMutation.mockResolvedValue({
      data: { publishContract: { id: 'contract-1', status: ContractStatusEnum.Active } },
    })
  })

  it('calls the mutation with the contract id', async () => {
    const { result } = renderHook(() => usePublishContract())

    await act(async () => result.current.publishContract('contract-1'))

    expect(mockPublishContractMutation).toHaveBeenCalledWith({
      variables: { input: { id: 'contract-1' } },
    })
  })

  it('shows a success toast when the contract is published', async () => {
    const { result } = renderHook(() => usePublishContract())

    await act(async () => result.current.publishContract('contract-1'))

    expect(addToast).toHaveBeenCalledWith({
      severity: 'success',
      translateKey: PUBLISH_CONTRACT_SUCCESS_KEY,
    })
  })

  it('shows an error toast and does not throw when the API returns no contract', async () => {
    mockPublishContractMutation.mockResolvedValue({ data: { publishContract: null } })
    const { result } = renderHook(() => usePublishContract())

    await expect(result.current.publishContract('contract-1')).resolves.toBeUndefined()

    expect(addToast).toHaveBeenCalledWith({
      severity: 'danger',
      translateKey: PUBLISH_CONTRACT_ERROR_KEY,
    })
  })

  it('shows an error toast and does not throw when the mutation rejects', async () => {
    mockPublishContractMutation.mockRejectedValue(new Error('network error'))
    const { result } = renderHook(() => usePublishContract())

    await expect(result.current.publishContract('contract-1')).resolves.toBeUndefined()

    expect(addToast).toHaveBeenCalledWith({
      severity: 'danger',
      translateKey: PUBLISH_CONTRACT_ERROR_KEY,
    })
  })
})
