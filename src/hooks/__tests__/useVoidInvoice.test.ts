import { ApolloError } from '@apollo/client'
import { renderHook } from '@testing-library/react'

import { onNetworkError } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'
import { useVoidInvoice } from '~/hooks/useVoidInvoice'

const mockVoidInvoiceMutation = jest.fn()
const mockUseVoidInvoiceMutation = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useVoidInvoiceMutation: (options: unknown) => mockUseVoidInvoiceMutation(options),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  onNetworkError: jest.fn(),
}))

const input = { id: 'invoice-1', generateCreditNote: false }

describe('useVoidInvoice', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseVoidInvoiceMutation.mockReturnValue([mockVoidInvoiceMutation, { loading: false }])
  })

  describe('GIVEN mutation options are passed', () => {
    describe('WHEN the hook is rendered', () => {
      it('THEN should forward them to the mutation hook', () => {
        const options = { context: { silentErrorCodes: [LagoApiError.NotVoidable] } }

        renderHook(() => useVoidInvoice(options))

        expect(mockUseVoidInvoiceMutation).toHaveBeenCalledWith(options)
      })
    })
  })

  describe('GIVEN the mutation is in flight', () => {
    describe('WHEN the hook is rendered', () => {
      it('THEN should expose the loading state', () => {
        mockUseVoidInvoiceMutation.mockReturnValue([mockVoidInvoiceMutation, { loading: true }])

        const { result } = renderHook(() => useVoidInvoice())

        expect(result.current.loading).toBe(true)
      })
    })
  })

  describe('GIVEN the mutation resolves', () => {
    describe('WHEN voidInvoice is called', () => {
      it('THEN should send the input and return the result', async () => {
        const mutationResult = { data: { voidInvoice: { id: 'invoice-1' } } }

        mockVoidInvoiceMutation.mockResolvedValueOnce(mutationResult)

        const { result } = renderHook(() => useVoidInvoice())
        const response = await result.current.voidInvoice(input)

        expect(mockVoidInvoiceMutation).toHaveBeenCalledWith({ variables: { input } })
        expect(response).toBe(mutationResult)
        expect(onNetworkError).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the mutation rejects with a network error', () => {
    describe('WHEN voidInvoice is called', () => {
      it('THEN should report it through the network error handler and return undefined', async () => {
        const networkError = new ApolloError({ networkError: new Error('Server error') })

        mockVoidInvoiceMutation.mockRejectedValueOnce(networkError)

        const { result } = renderHook(() => useVoidInvoice())
        const response = await result.current.voidInvoice(input)

        expect(onNetworkError).toHaveBeenCalledWith(networkError)
        expect(response).toBeUndefined()
      })
    })
  })

  describe('GIVEN the mutation rejects with a non-Error value', () => {
    describe('WHEN voidInvoice is called', () => {
      it('THEN should return undefined without reporting it', async () => {
        mockVoidInvoiceMutation.mockRejectedValueOnce('boom')

        const { result } = renderHook(() => useVoidInvoice())
        const response = await result.current.voidInvoice(input)

        expect(onNetworkError).not.toHaveBeenCalled()
        expect(response).toBeUndefined()
      })
    })
  })
})
