import { act, renderHook, waitFor } from '@testing-library/react'

import { SelfServeApiError } from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'

import { BillingInvoice, BillingInvoicesPage } from '../types'
import { useBillingInvoices } from '../useBillingInvoices'

const mockUseOrganizationInfos = jest.fn()
const mockGetBillingInvoices = jest.fn()

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockUseOrganizationInfos(),
}))

jest.mock('../billingApi', () => ({
  ...jest.requireActual('../billingApi'),
  getBillingInvoices: (...args: unknown[]) => mockGetBillingInvoices(...args),
}))

const ORGANIZATION_ID = 'production-id'

const invoice = (number: string): BillingInvoice => ({
  lagoId: `id-${number}`,
  number,
  issuingDate: '2026-11-11',
  totalAmountCents: 14392,
  currency: CurrencyEnum.Usd,
  paymentStatus: 'unpaid',
})

const FIRST_PAGE: BillingInvoicesPage = {
  invoices: [invoice('LAG-006'), invoice('LAG-005')],
  nextCursor: 'page-2',
}

const SECOND_PAGE: BillingInvoicesPage = { invoices: [invoice('LAG-004')], nextCursor: null }

const deferred = <T>(): { promise: Promise<T>; resolve: (value: T) => void } => {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((settle) => {
    resolve = settle
  })

  return { promise, resolve }
}

const numbersOf = (result: ReturnType<typeof useBillingInvoices>): string[] =>
  result.status === 'success' ? result.data.map(({ number }) => number) : []

describe('useBillingInvoices', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseOrganizationInfos.mockReturnValue({ organization: { id: ORGANIZATION_ID } })
  })

  describe('GIVEN invoices on several pages', () => {
    it('THEN should answer the first page, then append the next one on Load more', async () => {
      mockGetBillingInvoices.mockResolvedValueOnce(FIRST_PAGE).mockResolvedValueOnce(SECOND_PAGE)

      const { result } = renderHook(() => useBillingInvoices())

      await waitFor(() =>
        expect(result.current).toMatchObject({ status: 'success', hasMore: true }),
      )
      expect(numbersOf(result.current)).toEqual(['LAG-006', 'LAG-005'])

      act(() => result.current.loadMore())

      expect(result.current).toMatchObject({ isLoadingMore: true })
      await waitFor(() => expect(result.current).toMatchObject({ hasMore: false }))
      expect(numbersOf(result.current)).toEqual(['LAG-006', 'LAG-005', 'LAG-004'])
      expect(mockGetBillingInvoices).toHaveBeenNthCalledWith(1, ORGANIZATION_ID, {
        searchTerm: undefined,
      })
      expect(mockGetBillingInvoices).toHaveBeenNthCalledWith(2, ORGANIZATION_ID, {
        searchTerm: undefined,
        cursor: 'page-2',
      })
    })
  })

  describe('GIVEN the last page is loaded', () => {
    it('THEN should not load more', async () => {
      mockGetBillingInvoices.mockResolvedValue(SECOND_PAGE)

      const { result } = renderHook(() => useBillingInvoices())

      await waitFor(() => expect(result.current.status).toBe('success'))

      act(() => result.current.loadMore())

      expect(mockGetBillingInvoices).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN a search term', () => {
    it('THEN should send it trimmed', async () => {
      mockGetBillingInvoices.mockResolvedValue(SECOND_PAGE)

      renderHook(() => useBillingInvoices('  LAG-004 '))

      await waitFor(() =>
        expect(mockGetBillingInvoices).toHaveBeenCalledWith(ORGANIZATION_ID, {
          searchTerm: 'LAG-004',
        }),
      )
    })

    it('WHEN it changes while a search is pending THEN should drop the older answer', async () => {
      const older = deferred<BillingInvoicesPage>()

      mockGetBillingInvoices.mockReturnValueOnce(older.promise).mockResolvedValueOnce(SECOND_PAGE)

      const { result, rerender } = renderHook(({ term }) => useBillingInvoices(term), {
        initialProps: { term: 'LAG' },
      })

      rerender({ term: 'LAG-004' })

      await waitFor(() => expect(result.current.status).toBe('success'))
      await act(async () => older.resolve(FIRST_PAGE))

      expect(numbersOf(result.current)).toEqual(['LAG-004'])
    })
  })

  describe('GIVEN the first page fails', () => {
    it('THEN should answer the error, then the page after a refetch', async () => {
      const error = new Error('network')

      mockGetBillingInvoices.mockRejectedValueOnce(error).mockResolvedValueOnce(FIRST_PAGE)

      const { result } = renderHook(() => useBillingInvoices())

      await waitFor(() => expect(result.current).toMatchObject({ status: 'error', error }))

      act(() => result.current.refetch())

      await waitFor(() => expect(result.current.status).toBe('success'))
      expect(numbersOf(result.current)).toEqual(['LAG-006', 'LAG-005'])
    })
  })

  describe('GIVEN Load more fails', () => {
    it('THEN should keep the loaded invoices and answer the error', async () => {
      const error = new SelfServeApiError({
        serviceName: 'billing-accounts',
        status: 422,
        code: 'third_party_error',
        errorDetails: null,
      })

      mockGetBillingInvoices.mockResolvedValueOnce(FIRST_PAGE).mockRejectedValueOnce(error)

      const { result } = renderHook(() => useBillingInvoices())

      await waitFor(() => expect(result.current.status).toBe('success'))

      act(() => result.current.loadMore())

      await waitFor(() =>
        expect(result.current).toMatchObject({
          isLoadingMore: false,
          loadMoreError: error,
          hasMore: true,
        }),
      )
      expect(numbersOf(result.current)).toEqual(['LAG-006', 'LAG-005'])
    })

    it('WHEN the cursor expired THEN should reload the first page', async () => {
      const expired = new SelfServeApiError({
        serviceName: 'billing-accounts',
        status: 422,
        code: 'invalid_pagination_cursor',
        errorDetails: null,
      })

      mockGetBillingInvoices
        .mockResolvedValueOnce(FIRST_PAGE)
        .mockRejectedValueOnce(expired)
        .mockResolvedValueOnce(FIRST_PAGE)

      const { result } = renderHook(() => useBillingInvoices())

      await waitFor(() => expect(result.current.status).toBe('success'))

      act(() => result.current.loadMore())

      await waitFor(() => expect(mockGetBillingInvoices).toHaveBeenCalledTimes(3))
      expect(mockGetBillingInvoices).toHaveBeenLastCalledWith(ORGANIZATION_ID, {
        searchTerm: undefined,
      })
      await waitFor(() =>
        expect(result.current).toMatchObject({ status: 'success', loadMoreError: null }),
      )
    })
  })
})
