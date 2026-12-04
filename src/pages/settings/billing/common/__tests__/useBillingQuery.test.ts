import { act, renderHook, waitFor } from '@testing-library/react'

import { useBillingQuery } from '../useBillingQuery'

const mockUseOrganizationInfos = jest.fn()

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockUseOrganizationInfos(),
}))

const ORGANIZATION_ID = 'production-id'

const setOrganizationId = (id: string | undefined): void => {
  mockUseOrganizationInfos.mockReturnValue({ organization: id ? { id } : undefined })
}

const deferred = <T>(): { promise: Promise<T>; resolve: (value: T) => void } => {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((settle) => {
    resolve = settle
  })

  return { promise, resolve }
}

describe('useBillingQuery', () => {
  const read = jest.fn<Promise<string>, [string]>()

  beforeEach(() => {
    jest.clearAllMocks()
    setOrganizationId(ORGANIZATION_ID)
  })

  describe('GIVEN the organization is not loaded yet', () => {
    it('THEN should load without reading', () => {
      setOrganizationId(undefined)

      const { result } = renderHook(() => useBillingQuery(read))

      expect(result.current.status).toBe('loading')
      expect(read).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the read succeeds', () => {
    it('THEN should answer its data for the organization', async () => {
      read.mockResolvedValue('contract')

      const { result } = renderHook(() => useBillingQuery(read))

      expect(result.current.status).toBe('loading')

      await waitFor(() =>
        expect(result.current).toMatchObject({ status: 'success', data: 'contract' }),
      )
      expect(read).toHaveBeenCalledWith(ORGANIZATION_ID)
    })
  })

  describe('GIVEN the read fails', () => {
    it('THEN should answer the error, then the data after a refetch', async () => {
      const error = new Error('third_party_error')

      read.mockRejectedValueOnce(error).mockResolvedValueOnce('contract')

      const { result } = renderHook(() => useBillingQuery(read))

      await waitFor(() => expect(result.current).toMatchObject({ status: 'error', error }))

      act(() => result.current.refetch())

      expect(result.current.status).toBe('loading')
      await waitFor(() =>
        expect(result.current).toMatchObject({ status: 'success', data: 'contract' }),
      )
      expect(read).toHaveBeenCalledTimes(2)
    })
  })

  describe('GIVEN a block saves new data', () => {
    it('THEN should answer it without reading again', async () => {
      read.mockResolvedValue('contract')

      const { result } = renderHook(() => useBillingQuery(read))

      await waitFor(() => expect(result.current.status).toBe('success'))

      act(() => result.current.setData('saved contract'))

      expect(result.current).toMatchObject({ status: 'success', data: 'saved contract' })
      expect(read).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN the organization changes while a read is pending', () => {
    it('THEN should drop the answer for the previous organization', async () => {
      const previous = deferred<string>()

      read.mockReturnValueOnce(previous.promise).mockResolvedValueOnce('current contract')

      const { result, rerender } = renderHook(() => useBillingQuery(read))

      setOrganizationId('other-id')
      rerender()

      await waitFor(() =>
        expect(result.current).toMatchObject({ status: 'success', data: 'current contract' }),
      )

      await act(async () => previous.resolve('previous contract'))

      expect(result.current).toMatchObject({ status: 'success', data: 'current contract' })
      expect(read).toHaveBeenLastCalledWith('other-id')
    })
  })
})
