import { act, renderHook, waitFor } from '@testing-library/react'

import { SelfServeApiError } from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'

import { BillingInvoice, BillingInvoicesPage } from '../types'
import { BillingInvoicesResult, useBillingInvoices } from '../useBillingInvoices'

const mockUseOrganizationInfos = jest.fn()
const mockGetBillingInvoices = jest.fn()
const mockAddToast = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (toast: unknown) => mockAddToast(toast),
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockUseOrganizationInfos(),
}))

jest.mock('../billingApi', () => ({
  ...jest.requireActual('../billingApi'),
  getBillingInvoices: (...args: unknown[]) => mockGetBillingInvoices(...args),
}))

const ORGANIZATION_ID = 'production-id'

const invoice = (number: string): BillingInvoice => ({
  lago_id: `id-${number}`,
  number,
  issuing_date: '2026-11-11',
  total_amount_cents: 14392,
  currency: CurrencyEnum.Usd,
  payment_status: 'unpaid',
})

const FIRST_PAGE: BillingInvoicesPage = {
  invoices: [invoice('LAG-006'), invoice('LAG-005')],
  meta: { next_cursor: 'page-2' },
}

describe('useBillingInvoices', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseOrganizationInfos.mockReturnValue({ organization: { id: ORGANIZATION_ID } })
  })

  describe('GIVEN the search term changes', () => {
    it('THEN should report loading on the very first render with the new term', async () => {
      mockGetBillingInvoices
        .mockResolvedValueOnce({ invoices: [], meta: { next_cursor: null } })
        .mockReturnValueOnce(new Promise(() => {}))

      const statuses: BillingInvoicesResult['status'][] = []
      const { result, rerender } = renderHook(
        ({ searchTerm }: { searchTerm: string }) => {
          const invoices = useBillingInvoices(searchTerm)

          statuses.push(invoices.status)

          return invoices
        },
        { initialProps: { searchTerm: '' } },
      )

      await waitFor(() => expect(result.current.status).toBe('success'))

      const rendersBeforeSearch = statuses.length

      rerender({ searchTerm: 'LAG' })

      expect(statuses[rendersBeforeSearch]).toBe('loading')
      expect(statuses.slice(rendersBeforeSearch)).not.toContain('success')
      expect(mockGetBillingInvoices).toHaveBeenLastCalledWith(ORGANIZATION_ID, {
        searchTerm: 'LAG',
      })
    })
  })

  describe('GIVEN Load more fails', () => {
    it('THEN should keep the invoices already shown and report the error', async () => {
      mockGetBillingInvoices
        .mockResolvedValueOnce(FIRST_PAGE)
        .mockRejectedValueOnce(new Error('network'))

      const { result } = renderHook(() => useBillingInvoices())

      await waitFor(() => expect(result.current.status).toBe('success'))

      act(() => result.current.loadMore())

      await waitFor(() =>
        expect(mockAddToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: 'text_622f7a3dc32ce100c46a5154',
        }),
      )
      expect(result.current).toMatchObject({
        status: 'success',
        data: FIRST_PAGE.invoices,
        hasMore: true,
        isLoadingMore: false,
      })
    })
  })

  describe('GIVEN Load more answers that the cursor expired', () => {
    it('THEN should reload the first page', async () => {
      const expired = new SelfServeApiError({
        serviceName: 'billing-accounts',
        status: 422,
        code: 'validation_errors',
        errorDetails: { cursor: ['invalid_cursor'] },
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
      await waitFor(() => expect(result.current.status).toBe('success'))
    })
  })
})
